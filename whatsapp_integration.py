from fastapi import APIRouter, HTTPException, Request
import os
import requests
import asyncio
from agent import get_agent_response
from livekit_bridge import process_whatsapp_voice

router = APIRouter()

# --- WhatsApp Integration ---

WA_TOKEN = os.getenv("WA_ACCESS_TOKEN")
WA_PHONE_ID = os.getenv("WA_PHONE_NUMBER_ID")
WA_VERIFY_TOKEN = os.getenv("WA_VERIFY_TOKEN", "clinic_verify_token_123")

def send_whatsapp_message(to_number: str, message_text: str):
    """Sends a text message back to the user via WhatsApp Graph API."""
    url = f"https://graph.facebook.com/v18.0/{WA_PHONE_ID}/messages"
    headers = {
        "Authorization": f"Bearer {WA_TOKEN}",
        "Content-Type": "application/json"
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": to_number,
        "type": "text",
        "text": {"body": message_text}
    }
    try:
        response = requests.post(url, headers=headers, json=payload)
        if response.status_code != 200:
            print(f"Meta API Error ({response.status_code}): {response.text}")
        response.raise_for_status()
        print(f"WhatsApp message sent to {to_number}")
    except Exception as e:
        print(f"Error sending WhatsApp message: {e}")

def send_whatsapp_audio(to_number: str, media_id: str):
    """Sends an audio message back to the user via WhatsApp Graph API."""
    url = f"https://graph.facebook.com/v18.0/{WA_PHONE_ID}/messages"
    headers = {
        "Authorization": f"Bearer {WA_TOKEN}",
        "Content-Type": "application/json"
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": to_number,
        "type": "audio",
        "audio": {"id": media_id}
    }
    try:
        response = requests.post(url, headers=headers, json=payload)
        if response.status_code != 200:
            print(f"Meta Audio API Error ({response.status_code}): {response.text}")
        response.raise_for_status()
        print(f"WhatsApp audio sent to {to_number}")
    except Exception as e:
        print(f"Error sending WhatsApp audio: {e}")

@router.get("/webhook")
async def verify_webhook(request: Request):
    """Meta's verification for the Webhook."""
    params = request.query_params
    mode = params.get("hub.mode")
    token = params.get("hub.verify_token")
    challenge = params.get("hub.challenge")

    if mode == "subscribe" and token == WA_VERIFY_TOKEN:
            return int(challenge)
    
    raise HTTPException(status_code=403, detail="Verification failed")

@router.post("/webhook")
async def receive_webhook(request: Request):
    """Receives incoming messages from WhatsApp."""
    data = await request.json()
    
    try:
        entry = data.get("entry", [])[0]
        changes = entry.get("changes", [])[0]
        value = changes.get("value", {})
        messages = value.get("messages", [])
        
        if messages:
            incoming_msg = messages[0]
            wa_id = incoming_msg.get("from") # User's phone number
            text_body = incoming_msg.get("text", {}).get("body")
            audio_data = incoming_msg.get("audio")
            
            if audio_data:
                media_id = audio_data.get("id")
                print(f"WhatsApp VOICE message from {wa_id}, ID: {media_id}")
                
                # Use the LiveKit Bridge to get the Agent's AUDIO response directly
                # (No manual transcription or TTS used, as requested)
                # Since bridging can take time, we run it in a task and return 200 to WhatsApp
                async def bridge_task():
                    try:
                        response_media_id = await process_whatsapp_voice(wa_id, media_id)
                        if response_media_id:
                            send_whatsapp_audio(wa_id, response_media_id)
                        else:
                            print("No audio response from agent.")
                    except Exception as e:
                        print(f"Voice Bridge Error: {e}")
                
                asyncio.create_task(bridge_task())

            elif text_body:
                print(f"WhatsApp text from {wa_id}: {text_body}")
                ai_response = get_agent_response(text_body, user_id=wa_id)
                send_whatsapp_message(wa_id, ai_response)
                
    except Exception as e:
        print(f"Error processing webhook: {e}")

    return {"status": "ok"}
