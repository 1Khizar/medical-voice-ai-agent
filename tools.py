import datetime as dt
from pydantic import BaseModel, Field
from langchain_core.tools import tool
from sqlalchemy import select
from database import Sessionlocal, Appointment, PatientUser
import requests
import logging

from livekit.agents import function_tool, RunContext

class CheckAvailabilityInput(BaseModel):
    date: str = Field(description="The date to check in YYYY-MM-DD format. DO NOT guess this. This MUST come from the user.")
    time: str = Field(description="The specific time to check in HH:MM format. DO NOT guess this. This MUST come from the user.")

@function_tool()
async def check_availability(date: str, time: str) -> str:
    """
    Check if the doctor is available for a specific date and specific time.
    """
    if not date or not time or len(date) < 8:
        return "Validation Error: You must explicitly provide both date and time to check availability. Ask if missing."
    
    if time in ["00:00", "00:00:00", "12:00 AM", "T00:00:00", ""]:
        return "Validation Error: You submitted a default/empty time. You MUST explicitly ask the user for the hour and minute before calling this tool."
    
    try:
        # Normalize time from potentially ambiguous input
        # If user says "2", they often mean "2:00" or "02:00"
        # We need to distinguish AM/PM clearly.
        parts = time.lower().replace(" ", "").split(":")
        hour = int(parts[0])
        
        # Simple heuristic: if hour is 1-7 and no AM/PM specified, it's likely PM in a medical context, 
        # but better to force the agent to be explicit.
        if hour < 8 or hour >= 22:
             return f"Validation Error: {time} is outside our clinical hours (8:00 AM - 10:00 PM). If you meant {hour + 12 if hour < 12 else hour}:00, please clarify AM or PM."
    except Exception:
        pass

    if len(time) == 5:
        time = f"{time}:00"
    
    try:
        requested_start_time = dt.datetime.strptime(f"{date} {time}", "%Y-%m-%d %H:%M:%S")
        
        # --- NEW PAST DATE VALIDATION ---
        now = dt.datetime.now()
        # Today's midnight for fair comparison
        today_midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
        
        if requested_start_time < today_midnight:
            return (
                f"I'm sorry, but I can't check or book for the date {date} because it has already passed. "
                "Could you please provide a future date and time for your appointment?"
            )
    except Exception as e:
        return f"Invalid date/time format error: {e}"

    db = Sessionlocal()
    try:
        # Check if any non-canceled appointment exists at this exact time
        stmt = select(Appointment).where(
            Appointment.start_time == requested_start_time,
            Appointment.canceled == False
        )
        existing = db.execute(stmt).scalars().first()
        
        if existing:
            return f"No, the doctor is NOT available on {date} at {time}. That slot is already booked."
        else:
            return f"Yes, the doctor is available on {date} at {time}. Would you like to proceed with booking?"
    except Exception as e:
        return f"Error checking availability: {e}"
    finally:
        db.close()

class BookAppointmentInput(BaseModel):
    patient_name: str = Field(description="The name of the patient")
    date: str = Field(description="The exact date of the appointment in YYYY-MM-DD format")
    time: str = Field(description="The EXPLICITLY requested time in HH:MM format. DO NOT guess this. If the user didn't say the time, ask them!")
    reason: str = Field(description="The reason for the appointment")

@function_tool()
async def book_appointment(patient_name: str, date: str, time: str, reason: str) -> str:
    """
    Book an appointment for a patient at a specific date and time.
    """
    if time in ["00:00", "00:00:00", "12:00 AM", "T00:00:00", ""]:
        return "Validation Error: You submitted a default/empty time. You MUST explicitly ask the user for the hour and minute of the appointment before calling this tool."
    
    try:
        # Normalize and validate clinical hours
        parts = time.lower().replace(" ", "").split(":")
        hour = int(parts[0])
        
        # Hospital clinical hours: 8 AM to 10 PM
        if hour < 8 or hour >= 22:
             return f"Validation Error: {time} is outside our clinical hours (8:00 AM - 10:00 PM). If you meant {hour + 12 if hour < 12 else hour}:00 PM, please clarify."
    except Exception:
        pass

    if len(time) == 5:
        time = f"{time}:00"
    
    start_time_dt = dt.datetime.strptime(f"{date} {time}", "%Y-%m-%d %H:%M:%S")
    
    db = Sessionlocal()
    try:
        # Check if the patient exists in users table, if not create a guest entry 
        # so they show up in the Admin Dashboard and Patient Portal
        existing_user = db.execute(select(PatientUser).where(PatientUser.patient_name == patient_name)).scalars().first()
        if not existing_user:
            # Create a guest user account automatically
            new_user = PatientUser(patient_name=patient_name, password="voice_recorded_patient")
            db.add(new_user)
            db.flush()

        new_appointment = Appointment(
            patient_name=patient_name,
            reason=reason,
            start_time=start_time_dt
        )
        db.add(new_appointment)
        db.commit()
        db.refresh(new_appointment)
        
        # Professional date/time formatting
        formatted_dt = new_appointment.start_time.strftime("%B %d, %Y at %I:%M %p")
        
        return (
            f"CONFIRMED: Appointment ID #{new_appointment.id} has been successfully registered.\n"
            f"Patient: {patient_name}\n"
            f"Date & Time: {formatted_dt}\n"
            f"Reason: {reason}\n"
            "We look forward to seeing you!"
        )
    except Exception as e:
        db.rollback()
        return f"Error booking appointment: {e}"
    finally:
        db.close()

class CancelAppointmentInput(BaseModel):
    patient_name: str = Field(description="The name of the patient")
    date: str = Field(description="The date of the appointment to cancel in YYYY-MM-DD format")
    time: str = Field(description="The exact time of the appointment to cancel in HH:MM format. DO NOT guess this.")

@function_tool()
async def cancel_appointment(patient_name: str, date: str, time: str) -> str:
    """
    Cancel an appointment for a patient on a specific date and time.
    """
    if not patient_name or not date or len(date) < 8 or not time:
        return "Validation Error: You must provide patient_name, date, and time explicitly. DO NOT guess."
    
    if time in ["00:00", "00:00:00", "12:00 AM", "T00:00:00"]:
         return "Validation Error: Do not send default empty times. Ask the user for the explicit time."
    
    if len(time) == 5:
        time = f"{time}:00"

    try:
        exact_dt = dt.datetime.strptime(f"{date} {time}", "%Y-%m-%d %H:%M:%S")
    except Exception as e:
        return f"Invalid date/time format: {e}"

    db = Sessionlocal()
    try:
        stmt = select(Appointment).where(
            Appointment.patient_name == patient_name,
            Appointment.start_time == exact_dt,
            Appointment.canceled == False
        )
        appointments = db.execute(stmt).scalars().all()
        
        if not appointments:
            return f"No matching active appointments found for {patient_name} on {date} at {time}."
            
        for app in appointments:
            app.canceled = True
        
        db.commit()
        return f"Successfully canceled {len(appointments)} appointment(s) for {patient_name} on {date} at {time}."
    except Exception as e:
        db.rollback()
        return f"Error canceling appointment: {e}"
    finally:
        db.close()

# Define the tools the agent will use
clinical_tools = [check_availability, book_appointment, cancel_appointment]
