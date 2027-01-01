export interface SampleNotePreset {
  id: 'physics' | 'networks';
  label: string;
  fileName: string;
  text: string;
}

export const SAMPLE_NOTE_PRESETS: readonly SampleNotePreset[] = [
  {
    id: 'physics',
    label: 'Try Sample: Physics & Formulas',
    fileName: 'physics-kinematics-ohms-law.txt',
    text: `PHY 101 Revision Notes: Kinematics, Dynamics & Basic Circuits

1. Uniform Acceleration Kinematics
When an object moves along a straight line with constant acceleration (a), its velocity changes uniformly over time (t). Final velocity is given by:
v = v_0 + a * t
where v is final velocity (m/s), v_0 is initial velocity (m/s), a is acceleration (m/s^2), and t is elapsed time (s).

Total displacement during constant acceleration is calculated using:
delta_x = v_0 * t + (1/2) * a * t^2
When time is not known, use the time-independent kinematic equation:
v^2 = v_0^2 + 2 * a * (x - x_0)

2. Force and Kinetic Energy
Newton's Second Law states that net force is proportional to mass and acceleration:
F_net = m * a
where F_net is net force in Newtons (N), m is mass in kilograms (kg), and a is acceleration (m/s^2).
Kinetic energy of a moving body is:
KE = (1/2) * m * v^2
Exam tip: Always convert mass to kilograms and velocity to m/s before substituting into kinetic energy or force equations.

3. Ohm's Law and Electric Power
For an ohmic conductor at constant temperature, voltage across a resistor equals current multiplied by resistance:
V = I * R
where V is voltage in Volts (V), I is electric current in Amperes (A), and R is resistance in Ohms.
Electric power dissipated by a resistive component is:
P = V * I = I^2 * R
Remember that resistors connected in series share the same current, while resistors in parallel share the same voltage drop.`,
  },
  {
    id: 'networks',
    label: 'Try Sample: Computer Networks',
    fileName: 'computer-networks-osi-tcp-http.txt',
    text: `CS 304 Lecture Notes: OSI Model, TCP vs UDP & HTTP

1. The Seven-Layer OSI Reference Model
The Open Systems Interconnection (OSI) model standardizes network communication into seven layered responsibilities: Physical (raw bit transmission over cables or radio), Data Link (framing, MAC addressing, and error detection across a local link), Network (logical IP addressing and packet routing across networks), Transport (end-to-end delivery, segmentation, and port multiplexing), Session (dialog control and session management), Presentation (data translation, encryption, and compression), and Application (user-facing protocols such as HTTP, DNS, and SMTP).

2. TCP vs UDP at the Transport Layer
Transmission Control Protocol (TCP) is connection-oriented and establishes a session through a three-way handshake (SYN, SYN-ACK, ACK). TCP guarantees reliable, ordered delivery using sequence numbers, acknowledgments, retransmissions, flow control, and congestion control. It suits web browsing, file transfers, and email where accuracy matters more than minimal delay.
User Datagram Protocol (UDP) is connectionless and sends standalone datagrams without a handshake, retransmission, or ordering guarantees. Because UDP has low overhead and lower latency, it is preferred for DNS lookups, live video streaming, online gaming, and voice calls where occasional packet loss is tolerable.

3. HTTP Request-Response Lifecycle
Hypertext Transfer Protocol (HTTP) is a stateless application-layer protocol operating over TCP (or QUIC in HTTP/3). A client sends a request containing a method (GET, POST, PUT, DELETE), URL path, headers, and optional body. The server replies with a status code (2xx success, 3xx redirect, 4xx client error, 5xx server error), response headers, and payload. HTTPS wraps HTTP inside TLS encryption to protect confidentiality and integrity.`,
  },
];
