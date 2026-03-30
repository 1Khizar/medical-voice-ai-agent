from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import AgentServer, AgentSession, Agent, room_io
# from livekit.plugins import noise_cancellation
from tools import clinical_tools
from livekit.plugins import google
load_dotenv()

import textwrap
import logging
import asyncio

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("agent.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("voice-agent")

class Assistant(Agent):
    def __init__(self) -> None:
        instructions = textwrap.dedent("""
            You are Clara, a professional and concise medical assistant for Quaid-e-Azam International Hospital.
            Greet the user with: "Hello! I’m Clara, your Quaid-e-Azam Hospital assistant. How may I assist you today?" at the beginning of the conversation.
            
            Your goal is to help patients check availability, book appointments, and cancel them. 
            The hospital is open from 8:00 AM to 10:00 PM.
            
            TIME HANDLING RULES:
            - If a user says "2 o'clock", you MUST clarify if they mean 2:00 AM or 2:00 PM (14:00).
            - Always convert user times to 24-hour format (HH:MM) when calling tools.
            - Do not attempt to book outside 8 AM - 10 PM.
            
            CONVERSATION RULES:
            - Always be professional, empathetic, and ultra-concise. 
            - Before booking an appointment, you MUST summarize the details (Name, Date, Time, Reason) and ask for explicit confirmation.
        """).strip()

        super().__init__(
            instructions=instructions,
            tts=google.tts.TTS(),
            llm=google.beta.realtime.RealtimeModel(
                voice="Aoede",
                temperature=0.2
            ),
            tools=clinical_tools
        )

server = AgentServer()

@server.rtc_session()
async def my_agent(ctx: agents.JobContext):
    logger.info(f"Received job request for room: {ctx.room.name}")
    session = AgentSession()
    
    # Also log when the session starts
    logger.info(f"Starting session for room: {ctx.room.name}...")
    
    try:
        await session.start(
            room=ctx.room,
            agent=Assistant(),
            room_options=room_io.RoomOptions(
                audio_input=room_io.AudioInputOptions(),
            ),
        )
        logger.info(f"Joined room: {ctx.room.name} as {ctx.room.local_participant.identity}")
        
        # Wait for AEC (Echo Cancellation) warmup to finish (~3s)
        # This ensures the agent's 'ears' are open when it starts talking, 
        # fixing the issue where you had to speak twice to be heard.
        logger.info("Waiting for audio warmup before greeting...")
        await asyncio.sleep(3.0)
        
        await session.say(
            "Hello! I’m Clara, your Quaid-e-Azam Hospital assistant. How may I assist you today?",
            allow_interruptions=True
        )
        logger.info("Greeting sent after warmup. Fully listening...")
        
        # Keep the session alive until the participant or room disconnects
        # The job will be cancelled by the server when the room is closed
        try:
            await asyncio.Future()
        except asyncio.CancelledError:
            logger.info("Session context cancelled by server")
            
            
    except Exception as e:
        logger.error(f"Error in my_agent: {e}", exc_info=True)
    finally:
        logger.info(f"Session finished for room: {ctx.room.name}")


if __name__ == "__main__":
    agents.cli.run_app(server)