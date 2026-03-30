import { AccessToken } from "livekit-server-sdk";

const apiKey = "devkey";
const apiSecret = "supersecretkey1234567890abcdefgh";

const roomName = "test-room";
const identity = "user1";

const at = new AccessToken(apiKey, apiSecret, {
    identity: identity,
});

at.addGrant({
    roomJoin: true,
    room: roomName,
});

async function main() {
    const token = await at.toJwt();
    console.log(token);
}

main();