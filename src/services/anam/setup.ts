/**
 * MUST be imported before any module that CALLS createClient().
 * The browser SDK expects DOM WebRTC globals (RTCPeerConnection, MediaStream,
 * getUserMedia…) — react-native-webrtc provides them via registerGlobals().
 * Pattern from anam-org/react-native-demo.
 */
import { registerGlobals } from 'react-native-webrtc';
registerGlobals();
