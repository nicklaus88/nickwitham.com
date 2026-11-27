---
title: "Model Predictive Control on a Microcontroller: Bicopter Arm"

summary: "A tilting bicopter arm held by an MPC and Kalman filter I wrote in C++,
  running on an FPU-less Cortex-M0+. A from-scratch QP solver hits ±20° steps
  with 1° overshoot, where open loop overshoots by 18°."

cover: "./cover.jpg"
coverAlt: "3D-printed grey bicopter test rig on a wooden floor: a pivoting arm with
  a small propeller and motor at each end, an Arduino Nano RP2040 Connect on a
  green motor-driver board in the middle, mounted on a stand with a bearing"

# TODO: confirm dates before publishing. Earliest dated note is 2026-11-11.
category: "personal"
dateStart: 2026-11-11
dateEnd: 2026-11-26

tags: ["MPC", "Kalman Filter", "System Identification", "Quadratic Programming", "Embedded C++", "RP2040", "Python", "MediaPipe"]

featured: false

draft: false

videos:
  - youtubeId: "CYC12x9Vnl4"
    title: "Bicopter arm: open loop vs MPC, push test, 75° swings and the safety envelope"
    caption: "Open loop vs MPC on the same task, a push test, 75° swings, and the soft angle envelope, with live telemetry"
  - youtubeId: "1tN2JHXynts"
    title: "Bicopter arm following hand gestures tracked with MediaPipe"
    caption: "Hand control: the arm follows palm tilt from a webcam, with gestures to level, run demos and kill the motors"
---

## Overview

A single-axis bicopter test rig: a tilting arm with a brushed motor and propeller at each end. It's controlled by a model predictive controller and Kalman filter that I wrote in C++, running entirely on an Arduino Nano RP2040 Connect. That's a dual-core Cortex-M0+ with no floating-point unit, at about 2.2 µs per float multiply-add.

On ±20° steps the MPC peaks at 21.1° and settles within 1° in under 0.9 s. With fixed motor commands, the same arm overshoots to 38° and is still oscillating after 3 s.

| | |
|---|---|
| Hardware | Nano RP2040 Connect, LSM6DSOX IMU, L298P driver, 2 brushed motors, 2S Li-ion. No new hardware bought |
| Controller | Linear MPC at 50 Hz: 25-step (0.5 s) horizon, 8 move-blocked inputs, Riccati terminal cost, input limits, soft ±37.5° angle envelope |
| Solver | Exact primal active-set QP (range-space form), written from scratch; ~1.5 ms median solve with a hard 4 ms time budget |
| Estimator | 5-state Kalman filter at 100 Hz: angle, rate, motor torque, disturbance, gyro bias, plus the motor delay |
| Tooling | Python system identification and offline MPC design (generates the C++ header), a host closed-loop simulator that compiles the real firmware, Wi-Fi telemetry and an experiment runner |

## Results

| Test | Result |
|---|---|
| ±20° steps, open loop | Overshoots to 38°, still oscillating after 3 s |
| ±20° steps, MPC | Peak 21.1°, within 1° in under 0.9 s |
| ±5° steps, MPC | 2% overshoot, 0.21 s rise; the simulator predicted 2.1% |
| ±37.5° steps (75° swings) | Held inside the envelope, max 37.6° |
| Push test | Recovers from ~30° shoves |

![Two plots of arm angle against time for ±20° square-wave targets. Left, open loop with fixed motor commands: the arm overshoots to nearly ±38° and oscillates. Right, MPC: the arm follows each step closely with almost no overshoot](./open-loop-vs-mpc.png)

![Arm angle during ±37.5° steps: the arm swings 75° between the envelope limits and stays inside them, peaking at 37.6°](./big-swings.png)

## How it works

<figure class="block-diagram">
<div class="bd-scroll">
<svg viewBox="0 0 720 300" role="img" aria-labelledby="bd-title" xmlns="http://www.w3.org/2000/svg">
<title id="bd-title">Control loop block diagram. The reference angle r enters the MPC, which runs at 50 Hz and outputs a torque command. The command is converted to PWM duty and drives the motors and arm, which have a 20 ms delay and a 0.134 s lag. The IMU measures the arm at 100 Hz and feeds a Kalman filter that estimates angle, rate, torque, disturbance and gyro bias. The estimate is predicted 20 ms ahead and fed back to the MPC. The commands still in flight are fed to both the Kalman filter and the predictor.</title>
<defs>
<marker id="bd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="bd-head"/></marker>
</defs>
<rect class="bd-box bd-mine" x="80" y="40" width="170" height="60" rx="6"/>
<text class="bd-t" x="165" y="66">MPC · 50 Hz</text>
<text class="bd-s" x="165" y="85">active-set QP, 4 ms budget</text>
<rect class="bd-box" x="300" y="40" width="130" height="60" rx="6"/>
<text class="bd-t" x="365" y="66">Torque → duty</text>
<text class="bd-s" x="365" y="85">motor gain, PWM cap</text>
<rect class="bd-box bd-plant" x="480" y="40" width="220" height="60" rx="6"/>
<text class="bd-t" x="590" y="66">Motors + arm</text>
<text class="bd-s" x="590" y="85">20 ms delay · 0.134 s lag</text>
<rect class="bd-box" x="520" y="200" width="180" height="60" rx="6"/>
<text class="bd-t" x="610" y="226">IMU · 100 Hz</text>
<text class="bd-s" x="610" y="245">accel angle + gyro</text>
<rect class="bd-box bd-mine" x="300" y="200" width="170" height="60" rx="6"/>
<text class="bd-t" x="385" y="226">Kalman filter · 100 Hz</text>
<text class="bd-s" x="385" y="245">θ, θ̇, T, d, gyro bias</text>
<rect class="bd-box bd-mine" x="80" y="200" width="170" height="60" rx="6"/>
<text class="bd-t" x="165" y="226">Predict 20 ms ahead</text>
<text class="bd-s" x="165" y="245">covers the motor delay</text>
<line class="bd-line" x1="14" y1="70" x2="78" y2="70" marker-end="url(#bd-arrow)"/>
<text class="bd-l bd-start" x="14" y="61">r</text>
<line class="bd-line" x1="250" y1="70" x2="298" y2="70" marker-end="url(#bd-arrow)"/>
<text class="bd-l" x="257" y="61">T<tspan baseline-shift="sub" font-size="10">cmd</tspan></text>
<line class="bd-line" x1="430" y1="70" x2="478" y2="70" marker-end="url(#bd-arrow)"/>
<text class="bd-l" x="454" y="61">u</text>
<line class="bd-line" x1="610" y1="100" x2="610" y2="198" marker-end="url(#bd-arrow)"/>
<text class="bd-l bd-start" x="618" y="154">θ</text>
<line class="bd-line" x1="520" y1="230" x2="472" y2="230" marker-end="url(#bd-arrow)"/>
<line class="bd-line" x1="300" y1="230" x2="252" y2="230" marker-end="url(#bd-arrow)"/>
<text class="bd-l" x="276" y="221">x̂</text>
<line class="bd-line" x1="165" y1="200" x2="165" y2="102" marker-end="url(#bd-arrow)"/>
<text class="bd-l bd-end" x="157" y="154">x̂(t + 20 ms)</text>
<circle class="bd-dot" cx="272" cy="70" r="3"/>
<polyline class="bd-line bd-dash" points="272,70 272,160 220,160 220,198" marker-end="url(#bd-arrow)"/>
<polyline class="bd-line bd-dash" points="272,160 385,160 385,198" marker-end="url(#bd-arrow)"/>
<text class="bd-l bd-note bd-start" x="395" y="164">last 2 commands, still in flight</text>
<rect class="bd-key bd-mine" x="14" y="282" width="12" height="12" rx="2"/>
<text class="bd-s bd-start" x="32" y="292">written from scratch in C++, runs on the RP2040</text>
</svg>
</div>
</figure>

<style>
.block-diagram { margin-inline: 0; }
.block-diagram .bd-scroll { overflow-x: auto; }
.block-diagram svg { display: block; width: 100%; min-width: 600px; height: auto; font-family: var(--font-sans); }
.block-diagram .bd-box { fill: var(--bg-subtle); stroke: var(--text-muted); stroke-width: 1.25; }
.block-diagram .bd-mine { stroke: var(--accent); stroke-width: 2; }
.block-diagram .bd-key { fill: var(--bg-subtle); }
.block-diagram .bd-t { fill: var(--text); font-size: 14px; font-weight: 600; text-anchor: middle; }
.block-diagram .bd-s { fill: var(--text-muted); font-size: 12px; text-anchor: middle; }
.block-diagram .bd-l { fill: var(--text); font-size: 13px; font-style: italic; text-anchor: middle; }
.block-diagram .bd-note { fill: var(--text-muted); font-style: normal; font-size: 12px; }
.block-diagram .bd-line { stroke: var(--text-muted); stroke-width: 1.5; fill: none; }
.block-diagram .bd-dash { stroke-dasharray: 5 4; }
.block-diagram .bd-head, .block-diagram .bd-dot { fill: var(--text-muted); }
.block-diagram .bd-start { text-anchor: start; }
.block-diagram .bd-end { text-anchor: end; }
</style>

**Plant model and system identification.** Every experiment (free swing, PRBS, chirp, static sweeps) runs on the board with fixed timing and streams over Wi-Fi. The fitted model is a lightly damped arm with sin gravity and stick-slip friction, driven by motors with a first-order lag and a pure delay:

$$
\begin{aligned}
\ddot\theta &= -\omega_n^2 \sin(\theta - \theta_{eq}) - 2\zeta\omega_n\dot\theta + T + d - f_\text{friction} \\
\tau\,\dot T &= T_\text{cmd}(t - D) - T
\end{aligned}
$$

where $\theta$ is the arm angle, $T$ the motor torque (as an angular acceleration), $d$ an unmodelled disturbance and $D$ the pure delay.

| Parameter | Value | Source |
|---|---|---|
| $\omega_n$, $\zeta$ | 5.75 rad/s, 0.15 | PRBS + chirp fit |
| Motor lag $\tau$ | 0.134 s | Chirp (an earlier PRBS-only fit gave 0.20 s) |
| Pure delay $D$ | 20 ms (2 ticks) | Chirp phase |
| Motor gain | ≈ 29.5 deg/s² per duty, each motor | PRBS; static sweeps confirmed linear and symmetric |

Models were scored by their 0.5 s prediction error (the MPC horizon) on runs the fit never saw. The delay only showed up in the chirp's phase. Adding it and refitting halved the held-out PRBS error (2.5° → 1.3°) and doubled the simulated closed-loop delay margin (20 → 40 ms). A two-time-constant motor model gave no improvement, so I dropped it.

**MPC formulation.**
- **State** $x = [\theta - r,\ \dot\theta,\ T - T_{ss}]$, discretized at 20 ms. $T_{ss}$ is the torque that holds the reference, computed from the disturbance estimate and the nonlinear gravity term, so tracking is offset-free.
- **Cost** $Q = \operatorname{diag}(1/2^2,\ 1/30^2,\ 0)$, $R = 1/15^2$, normalized by acceptable errors. The terminal cost $P$ comes from the discrete Riccati equation, so with no constraints active the MPC equals the LQR gain (the design script checks this).
- **Move blocking.** 25 steps with input blocks [1,1,1,2,2,3,5,10] give 8 decision variables $z$, and the condensed QP is $\min_z \tfrac12 z^\top H z + (Fx)^\top z$ with an 8×8 $H$ computed offline.
- **Soft envelope.** $\lvert\theta_k\rvert \le 37.5^\circ + s$ at steps $k = 3, 7, 13, 25$, with slack cost $5000\,s + 20\,s^2$. Four rows were as accurate as eight at half the worst-case iterations, and a hard constraint could go infeasible under a disturbance.
- **Delay.** The MPC plans from the Kalman state pushed 20 ms forward through the two commands already sent, so each new input acts on exactly that state.

**QP solver.** A primal active-set method, chosen because it's exact, finite and feasible at every iterate: a time budget can stop it early and it still returns a valid input. The Hessian never changes, so H⁻¹ and the constraint products are precomputed. Each iteration builds the working-set system from table lookups, factors it with a Cholesky (usually under 5×5), and gets the step and multipliers together. I verified it against a Python reference on 4,000 random states with KKT checks: worst case 17–20 iterations, envelope violation under 1e-5°. On the board that's ~0.8 ms per iteration and ~1.5 ms median per solve. The first version refactored H every iteration and was replaced.

**Estimation.** A steady-state Kalman filter over [θ, θ̇, T, d, b<sub>gyro</sub>], fed by the accelerometer angle (σ ≈ 2.6° with props spinning) and the gyro. It keeps the last two commands, since the motors respond to each one 20 ms after it's sent, and feeds the gap between sin gravity and its linearization in as an extra acceleration (about 10% at 37.5°). The gyro bias state went in after a 6 °/s bias error caused 8.5° of angle error; with it, the error is about 0.01°.

**Real-time loop and safety.**

| Mechanism | Detail |
|---|---|
| Loop | 100 Hz filter and motors; MPC on every second tick |
| Time budget | The solver stops after 4 ms and returns its current (feasible) answer |
| Filter clock | If the loop drops whole ticks, the filter is propagated through them so it never falls behind real time |
| Wi-Fi scheduling | Telemetry sends only when ≥ 6 ms remain before the next tick. Dropped ticks in the 75° test fell from 112 to 12 |
| Guards | Stop at +42° / −44°. A gyro-only angle must agree with the estimate within 6°; a non-finite estimate, or 1.5 s of Wi-Fi silence, stops the motors; PWM capped at 120/255 |

**Verification before hardware.** A host simulator compiles the unchanged firmware sources against a 1 kHz nonlinear plant with stick-slip friction, motor lag and delay, and sensor noise. It also emulates the board's solve times, so late and dropped ticks behave as they do on hardware. It predicted 2.1% overshoot on ±5° steps; the hardware gave 2.0%.

## Hand control with MediaPipe

The same filter and MPC, with a new reference source: a laptop webcam tracks my hand and streams angle setpoints to the board over Wi-Fi. The controller is unchanged; only the setpoint and the command link are new.

- **Perception.** MediaPipe HandLandmarker finds 21 hand landmarks at ~30 fps (16.6 ms per frame on CPU). The tilt of the wrist-to-knuckle vector, smoothed and passed through a deadband, sets the target angle (±30° at about 50° of hand tilt). The MPC's slew limit and soft envelope still apply, so a jumpy hand can't ask for more than the controller allows.
- **Gestures.** Rule-based finger-extension checks, no training data. Open palm starts and tracks, a fist levels the arm, two or three fingers run square-wave or sine demos, and a raised middle finger kills the motors. A debounced state machine acts on each change of gesture, and it is unit-tested with fake frames.
- **Link.** UDP setpoints at 25 Hz with a keep-alive. A kill is repeated until the next start, so one lost packet can't leave the motors on. New watchdogs on the board level the arm after 3 s without a setpoint and stop it after 8 s.

| Metric | Result |
|---|---|
| Tracking, slow hand moves | 2.3° RMS error |
| Tracking, fast sweeps | 4.2° RMS error, ~80 ms setpoint-to-arm lag |
| MPC solve time | 1.5 ms mean, 1.7 ms max, 0 missed ticks |

The hardest part was the link, not the vision. Logging the setpoints the laptop sent next to the ones the board received showed about 90% of commands being lost on a phone hotspot. That loss caused the arm to drop to level mid-move and made the kill gesture unreliable. Moving to a 2.4 GHz network, turning off Wi-Fi power saving and lengthening the watchdogs brought delivery to about 90%.

## Hard problems

- **The first envelope version tripped the safety guard.** Solves took up to 18 ms on a 10 ms loop, so ticks were dropped and the filter fell 17° behind. With board timing emulated, the simulator tripped the guard at 7.9 s; the hardware tripped at 8 s. That confirmed the cause before any fix was flashed. I rewrote the solver to precompute everything state-independent, added the time budget, and added a filter clock that catches up dropped ticks.
- **The arm "couldn't" reach −37.5°.** It wasn't the motors. A damaged prop's vibration biased the accelerometer by up to 20°, and the angle guard couldn't see it. Comparing the estimate with the integrated gyro found it. I replaced the props and added the gyro cross-check guard; replayed on every log, it trips on both bad-prop runs and never on the good ones.
- **The solver cycled in float32.** At the optimum the gradient is ~1e-5, and the conditioning magnified that into steps that never passed a "step is ~0" test. Checking the KKT multipliers after every full step fixed it, verified against the reference solver on 4,000 random states.
- **Calibration bugs found along the way.** The IMU library read the gyro 12.8% low (fixed against the datasheet scale), and a failed I²C read returned NaN, which silently disabled the angle guard. NaNs are now rejected, and an invalid estimate stops the motors.

![Two plots of arm angle against time during a descending staircase of targets. Left, old props: below about −20° the angle estimate is pulled toward level and ends about 20° above the gyro integral, which reaches the stand at −47.4°. Right, new props: the estimate follows the gyro integral down to −40°](./imu-fault.png)

## Next steps

- Train a reinforcement learning controller on the same rig and compare it against the MPC.
- Switch to a faster RP2040 Arduino core with hardware-optimized float routines, to allow a longer horizon or a higher MPC rate.
- Re-run the delay-margin sweep on hardware with the delay-aware model; the simulator predicts 40 ms, up from 20 ms.
