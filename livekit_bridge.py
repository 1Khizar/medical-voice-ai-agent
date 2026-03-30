import os
import requests
import asyncio
import io
import wave
import uuid
import time
from dotenv import load_dotenv
from livekit import rtc
from pydub import AudioSegment

load_dotenv()

# LiveKit Config
LIVEKIT_URL = os.getenv("LIVEKIT_URL")
LIVEKIT_API_KEY = os.getenv("LIVEKIT_API_KEY")
LIVEKIT_API_SECRET = os.getenv("LIVEKIT_API_SECRET")

# WhatsApp Config
WA_TOKEN = os.getenv("WA_ACCESS_TOKEN")
WA_PHONE_ID = os.getenv("WA_PHONE_NUMBER_ID")

class LiveKitWhatsAppBridge:
    def __init__(self, room_name: str):
        self.room_name = room_name
        self.room = rtc.Room()
        self.audio_source = rtc.AudioSource(16000, 1) # 16kHz Mono
        self.recorded_chunks = []
        self.agent_found = asyncio.Event()
        self.response_complete = asyncio.Event()
        self.agent_track = None
        self.last_audio_time = time.time()

    async def connect(self):
        token = (
            rtc.AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET)
            .with_identity(f"whatsapp_bridge_{uuid.uuid4().hex[:6]}")
            .with_name("WhatsApp Bridge")
            .with_grants(rtc.VideoGrants(room_join=True, room=self.room_name))
            .to_jwt()
        )
        await self.room.connect(LIVEKIT_URL, token)
        print(f"Connected to room: {self.room_name}")

        @self.room.on("track_subscribed")
        def on_track_subscribed(track, publication, participant):
            if track.kind == rtc.TrackKind.KIND_AUDIO:
                print(f"Subscribed to agent audio track: {track.sid}")
                self.agent_track = track
                asyncio.create_task(self.record_agent_response(track))
                self.agent_found.set()

    async def record_agent_response(self, track: rtc.AudioTrack):
        audio_stream = rtc.AudioStream(track)
        silence_threshold = 1.5 # seconds of silence to consider response done
        
        async for frame in audio_stream:
            self.recorded_chunks.append(frame.data)
            self.last_audio_time = time.time()
            
            # Check for silence (if we haven't received audio for a while)
            # This is a bit tricky with async for, so we might need a timeout
        
    async def wait_for_response(self, timeout=30):
        start_time = time.time()
        while time.time() - start_time < timeout:
            if self.agent_track and time.time() - self.last_audio_time > 1.5:
                if len(self.recorded_chunks) > 0:
                    print("Agent finished speaking.")
                    break
            await asyncio.sleep(0.5)

    async def send_audio(self, pcm_data: bytes):
        # Publish audio track
        publication = await self.room.local_participant.publish_track(
            rtc.LocalAudioTrack.create_audio_track("whatsapp_voice", self.audio_source)
        )
        print("Published WhatsApp audio track")

        # Push frames (assuming pcm_data is 16kHz Mono 16-bit)
        frame_duration_ms = 20
        samples_per_frame = 16000 * frame_duration_ms // 1000
        bytes_per_sample = 2
        chunk_size = samples_per_frame * bytes_per_sample
        
        for i in range(0, len(pcm_data), chunk_size):
            chunk = pcm_data[i : i + chunk_size]
            if len(chunk) < chunk_size:
                break
            
            # Create AudioFrame from bytes
            frame = rtc.AudioFrame(
                data=chunk,
                sample_rate=16000,
                num_channels=1,
                samples_per_channel=samples_per_frame
            )
            await self.audio_source.capture_frame(frame)
            await asyncio.sleep(frame_duration_ms / 1000.0)

    async def disconnect(self):
        await self.room.disconnect()

def convert_to_pcm_16k(input_file_path: str) -> bytes:
    """Converts any audio file to 16kHz Mono 16-bit PCM."""
    audio = AudioSegment.from_file(input_file_path)
    audio = audio.set_frame_rate(16000).set_channels(1).set_sample_width(2)
    return audio.raw_data

def save_pcm_as_ogg(pcm_data: bytes, output_path: str):
    """Saves raw PCM data as an OGG file (Opus) for WhatsApp."""
    audio = AudioSegment(
        pcm_data,
        frame_rate=16000,
        sample_width=2,
        channels=1
    )
    # opus is preferred for WhatsApp voice notes
    audio.export(output_path, format="ogg", codec="libopus")

async def get_whatsapp_media_url(media_id: str):
    url = f"https://graph.facebook.com/v18.0/{media_id}"
    headers = {"Authorization": f"Bearer {WA_TOKEN}"}
    resp = requests.get(url, headers=headers)
    resp.raise_for_status()
    return resp.json().get("url")

async def download_media(url: str, save_path: str):
    headers = {"Authorization": f"Bearer {WA_TOKEN}"}
    resp = requests.get(url, headers=headers)
    resp.raise_for_status()
    with open(save_path, "wb") as f:
        f.write(resp.content)

def upload_whatsapp_media(file_path: str) -> str:
    """Uploads a file to WhatsApp and returns the media ID."""
    url = f"https://graph.facebook.com/v18.0/{WA_PHONE_ID}/media"
    headers = {"Authorization": f"Bearer {WA_TOKEN}"}
    files = {
        "file": (os.path.basename(file_path), open(file_path, "rb"), "audio/ogg"),
    }
    data = {"messaging_product": "whatsapp"}
    resp = requests.post(url, headers=headers, files=files, data=data)
    resp.raise_for_status()
    return resp.json().get("id")

async def process_whatsapp_voice(wa_id: str, media_id: str):
    """Bridges the high-level voice-to-voice flow."""
    temp_in = f"temp_in_{wa_id}.ogg"
    temp_out = f"temp_out_{wa_id}.ogg"
    
    try:
        # 1. Download
        media_url = await get_whatsapp_media_url(media_id)
        await download_media(media_url, temp_in)
        
        # 2. Convert to PCM
        pcm_bytes = convert_to_pcm_16k(temp_in)
        
        # 3. Connect to LiveKit
        bridge = LiveKitWhatsAppBridge(room_name=f"room_{wa_id}")
        await bridge.connect()
        
        # 4. Stream audio into the room
        await bridge.send_audio(pcm_bytes)
        
        # 5. Wait for agent to respond
        # Wait a bit for the agent to start speaking if they haven't yet
        print("Waiting for agent response...")
        await bridge.wait_for_response()
        
        # 6. Gather recording
        if bridge.recorded_chunks:
            agent_pcm = b"".join(bridge.recorded_chunks)
            save_pcm_as_ogg(agent_pcm, temp_out)
            
            # 7. Disconnect
            await bridge.disconnect()
            
            # 8. Upload to WA
            response_media_id = upload_whatsapp_media(temp_out)
            return response_media_id
        else:
            await bridge.disconnect()
            return None
            
    finally:
        # Cleanup
        for f in [temp_in, temp_out]:
            if os.path.exists(f):
                os.remove(f)
