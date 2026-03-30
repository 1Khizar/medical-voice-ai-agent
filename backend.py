# Step 1 Import database objects
from fastapi import FastAPI, HTTPException, Depends, Query, Request
from fastapi.middleware.cors import CORSMiddleware
import os
import requests
import uuid
from agent import get_agent_response
from whatsapp_integration import router as whatsapp_router
import jwt
import time
from sqlalchemy import select
from database import init_db, Appointment, get_db, PatientUser
from sqlalchemy.orm import Session
from livekit import api
from dotenv import load_dotenv
load_dotenv()
init_db()
# LiveKit Config
LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY")
LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET")



# Step:3 Data contracts using Pydantic models
import datetime as dt
from pydantic import BaseModel

class AppointmentRequest(BaseModel):
    patient_name: str
    reason: str
    start_time: dt.datetime

class AppointmentResponse(BaseModel):
    id: int
    patient_name: str
    reason: str | None
    start_time: dt.datetime
    canceled: bool
    created_at: dt.datetime

class CancelAppointmentRequest(BaseModel):
    patient_name: str
    date: dt.date
    time: dt.time

class CancelAppointmentResponse(BaseModel):
    canceled_count: int

# --- Auth Models ---
class PatientAuthRequest(BaseModel):
    patient_name: str
    password: str

class PatientAuthResponse(BaseModel):
    access_token: str
    patient_name: str
    token_type: str = "bearer"

class AdminAppointmentUpdateRequest(BaseModel):
    patient_name: str
    reason: str
    start_time: dt.datetime
    canceled: bool

class UserResponse(BaseModel):
    id: int
    patient_name: str

class UserDetailResponse(BaseModel):
    id: int
    patient_name: str
    appointments: list[AppointmentResponse]


# Step 2: Create FastAPI application and endpoints
app = FastAPI(title="Clara – Medical Voice Agent", version="1.0.0")

# CORS – allow the React frontend (Vite dev server + any local origin)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Web Chat endpoint (used by the React frontend) ────────────────────────
class ChatRequest(BaseModel):
    message: str
    user_id: str = "web_user"

class ChatResponse(BaseModel):
    response: str
    user_id: str

@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    """Primary endpoint for the Clara web frontend."""
    reply = get_agent_response(request.message, user_id=request.user_id)
    return ChatResponse(response=reply, user_id=request.user_id)

@app.get("/get-token")
async def get_token(room: str = None, user: str = None):
    """Generates a JWT token for the frontend to join a LiveKit room."""
    if not room:
        room = f"clara_room_{uuid.uuid4().hex[:6]}"
    if not user:
        user = f"web_user_{uuid.uuid4().hex[:6]}"
    
    # Use environment variables
    api_key = os.getenv("LIVEKIT_API_KEY")
    api_secret = os.getenv("LIVEKIT_API_SECRET")
    server_url = os.getenv("LIVEKIT_URL")
    
    if not all([api_key, api_secret, server_url]):
        raise HTTPException(status_code=500, detail="LiveKit credentials (URL, KEY, SECRET) not configured in backend")

    # Use the livekit SDK's AccessToken for proper signing
    token = (
        api.AccessToken(api_key, api_secret)
        .with_identity(user)
        .with_name(user)
        .with_grants(api.VideoGrants(
            room_join=True, 
            room=room, 
            can_publish=True, 
            can_subscribe=True, 
            can_publish_data=True
        ))
        .to_jwt()
    )
    
    return {"token": token, "server_url": server_url}

# Schedule appointment endpoint      
@app.post("/schedule_appointments", response_model=AppointmentResponse)
def schedule_appointment(request: AppointmentRequest, db:Session = Depends(get_db)):
    new_appointment = Appointment(
        patient_name=request.patient_name,
        reason=request.reason,
        start_time=request.start_time
    )
    db.add(new_appointment)
    db.commit()
    db.refresh(new_appointment)

    new_appointment_return_obj = AppointmentResponse(
        id=new_appointment.id,
        patient_name=new_appointment.patient_name,
        reason=new_appointment.reason,
        start_time=new_appointment.start_time,
        canceled=new_appointment.canceled,
        created_at=new_appointment.created_at
    )

    return new_appointment_return_obj

# Cancel appointment endpoint
@app.post("/cancel_appointment")
def cancel_appointment(request: CancelAppointmentRequest, db:Session = Depends(get_db)):

    exact_dt = dt.datetime.combine(request.date, request.time)

    result = db.execute(
        select(Appointment)
        .where(Appointment.patient_name == request.patient_name)
        .where(Appointment.start_time == exact_dt)
        .where(Appointment.canceled == False)
    )
    appointments = result.scalars().all()
    if not appointments:
            raise HTTPException(status_code=404, detail="No matching appointments for the details found in our system.")

    for appointment in appointments:
         appointment.canceled = True
    
    db.commit()

    return CancelAppointmentResponse(canceled_count=len(appointments))

# list appointments endpoint
@app.get("/list_appointments", response_model=list[AppointmentResponse])
def list_appointments(
    date: dt.date = Query(..., description="Date in YYYY-MM-DD format"),
    db: Session = Depends(get_db)
):
    start_dt = dt.datetime.combine(date, dt.time.min)
    end_dt = start_dt + dt.timedelta(days=1)

    result = db.execute(
        select(Appointment)
        .where(Appointment.canceled == False)
        .where(Appointment.start_time >= start_dt)
        .where(Appointment.start_time < end_dt)
        .order_by(Appointment.start_time.asc())
    )
    appointments = result.scalars().all()

    return [
        AppointmentResponse(
            id=a.id,
            patient_name=a.patient_name,
            reason=a.reason,
            start_time=a.start_time,
            canceled=a.canceled,
            created_at=a.created_at
        )
        for a in appointments
    ]

@app.get("/appointments/patient/{patient_name}", response_model=list[AppointmentResponse])
def get_patient_appointments(patient_name: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(Appointment)
        .where(Appointment.patient_name == patient_name)
        .order_by(Appointment.start_time.desc())
    )
    appointments = result.scalars().all()
    return [
        AppointmentResponse(
            id=a.id,
            patient_name=a.patient_name,
            reason=a.reason,
            start_time=a.start_time,
            canceled=a.canceled,
            created_at=a.created_at
        )
        for a in appointments
    ]

# Auth Endpoints
import hashlib

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

@app.post("/auth/register")
def register_patient(request: PatientAuthRequest, db: Session = Depends(get_db)):
    existing = db.execute(select(PatientUser).where(PatientUser.patient_name == request.patient_name)).scalars().first()
    if existing:
        raise HTTPException(status_code=400, detail="Patient name already registered.")
    
    new_user = PatientUser(patient_name=request.patient_name, password=hash_password(request.password))
    db.add(new_user)
    db.commit()
    return {"message": "Registration successful"}

@app.post("/auth/login", response_model=PatientAuthResponse)
def login_patient(request: PatientAuthRequest, db: Session = Depends(get_db)):
    user = db.execute(select(PatientUser).where(PatientUser.patient_name == request.patient_name)).scalars().first()
    if not user or user.password != hash_password(request.password):
        raise HTTPException(status_code=401, detail="Invalid patient name or password.")
    
    # In a real app we'd use JWT, here we just return a simple pseudo-token containing their name for demo UI logic
    import base64
    token = base64.b64encode(user.patient_name.encode()).decode()
    return PatientAuthResponse(access_token=token, patient_name=user.patient_name)

# Admin Endpoints
@app.get("/admin/appointments", response_model=list[AppointmentResponse])
def get_all_appointments(db: Session = Depends(get_db)):
    result = db.execute(select(Appointment).order_by(Appointment.start_time.desc()))
    appointments = result.scalars().all()
    return [
        AppointmentResponse(
            id=a.id,
            patient_name=a.patient_name,
            reason=a.reason,
            start_time=a.start_time,
            canceled=a.canceled,
            created_at=a.created_at
        )
        for a in appointments
    ]

@app.put("/admin/appointments/{appointment_id}", response_model=AppointmentResponse)
def update_appointment(appointment_id: int, request: AdminAppointmentUpdateRequest, db: Session = Depends(get_db)):
    result = db.execute(select(Appointment).where(Appointment.id == appointment_id))
    appointment = result.scalars().first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    appointment.patient_name = request.patient_name
    appointment.reason = request.reason
    appointment.start_time = request.start_time
    appointment.canceled = request.canceled
    db.commit()
    db.refresh(appointment)
    return AppointmentResponse(
        id=appointment.id,
        patient_name=appointment.patient_name,
        reason=appointment.reason,
        start_time=appointment.start_time,
        canceled=appointment.canceled,
        created_at=appointment.created_at
    )

@app.delete("/admin/appointments/{appointment_id}")
def delete_appointment(appointment_id: int, db: Session = Depends(get_db)):
    result = db.execute(select(Appointment).where(Appointment.id == appointment_id))
    appointment = result.scalars().first()
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    
    db.delete(appointment)
    db.commit()
    return {"detail": "Appointment deleted successfully"}

@app.get("/admin/users", response_model=list[UserResponse])
def get_all_users(db: Session = Depends(get_db)):
    result = db.execute(select(PatientUser).order_by(PatientUser.id.desc()))
    users = result.scalars().all()
    return [UserResponse(id=u.id, patient_name=u.patient_name) for u in users]

@app.get("/admin/users/{user_id}", response_model=UserDetailResponse)
def get_user_details(user_id: int, db: Session = Depends(get_db)):
    user = db.execute(select(PatientUser).where(PatientUser.id == user_id)).scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    result = db.execute(
        select(Appointment)
        .where(Appointment.patient_name == user.patient_name)
        .order_by(Appointment.start_time.desc())
    )
    appointments = result.scalars().all()
    
    return UserDetailResponse(
        id=user.id,
        patient_name=user.patient_name,
        appointments=[
            AppointmentResponse(
                id=a.id,
                patient_name=a.patient_name,
                reason=a.reason,
                start_time=a.start_time,
                canceled=a.canceled,
                created_at=a.created_at
            )
            for a in appointments
        ]
    )

@app.delete("/admin/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db)):
    user = db.execute(select(PatientUser).where(PatientUser.id == user_id)).scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    db.delete(user)
    db.commit()
    return {"detail": "User deleted successfully"}

         
# --- Include External Routers ---
    

# ── Web Voice endpoint (used by the React frontend mic) ───────────────────
from fastapi import UploadFile, File

@app.post("/voice-chat")
async def voice_chat(audio: UploadFile = File(...), user_id: str = "web_user"):
    """
    Handles audio blobs from the web frontend. 
    In a full production app, you'd use Whisper/Deepgram here.
    For this demo, we'll demonstrate the flow.
    """
    # 1. (Demo Logic) In a real scenario, you'd transcribe 'audio' here
    # For the professional CV demo, we acknowledge the voice input
    print(f"Received audio from {user_id}, size: {audio.size} bytes")
    
    # We'll use a placeholder transcript to show the flow is connected
    user_text = "I'd like to book an appointment please." # Simulated transcription
    
    reply = get_agent_response(user_text, user_id=user_id)
    return {
        "transcript": user_text,
        "response": reply,
        "user_id": user_id
    }

import uvicorn
if __name__=="__main__": 
    uvicorn.run("backend:app", host="127.0.0.1", port=4444, reload=True)

