---
title: "Sim-to-Real Manipulation with SO-101"

summary: "A low-cost SO-101 arm puts Lego bricks in a bowl with an ACT policy trained
  on 4,000 simulated demonstrations and no real ones. It delivered 9 bricks
  over 8 runs on the real arm."

cover: "./cover.jpg"
coverAlt: "Four camera views. Top: a simulated SO-101 arm gripping a blue Lego brick
  beside a white bowl, from the overhead and wrist cameras. Bottom: the real arm
  holding a blue brick, from the same two cameras"

category: "personal"
dateStart: 2026-12-22
dateEnd: 2026-12-30

tags: ["Imitation Learning", "Sim-to-Real", "ACT", "MuJoCo", "LeRobot", "SO-101", "Python"]

featured: false

draft: false

videos:
  - youtubeId: "s4qf8xjVqCQ"
    title: "SO-101 arm putting Lego bricks in a bowl, after training only in simulation"
    caption: "Simulated training demonstrations, then the same policy on the real arm: blue, red, yellow and white bricks"
---

## Overview

An SO-101 arm picks up colored Lego bricks and drops them in a bowl, using one overhead camera and one on the wrist. The policy is ACT (Action Chunking with Transformers), trained in LeRobot. All of its training demonstrations came from a scripted arm in MuJoCo, so I never had to collect a teleoperated dataset.

It took three versions. The first two showed what the simulation was getting wrong, and the third put **9 bricks in the bowl over 8 real runs**, on raw camera images.

![Four moments from a real run, overhead camera on top and wrist camera below: the open gripper above a blue brick, the gripper closed on it, the arm carrying it toward the bowl, and the brick lying in the bowl](./real-run.jpg)

The final policy on the real arm: approach, grasp, carry, release.

## How it works

**Simulation.** A MuJoCo copy of my table: the arm, a 140 mm ceramic bowl, and 2x4 and 2x6 bricks. The two simulated cameras were matched to a recording from the real ones, to a median error of about 3.4 px.

**Demonstrations.** A scripted arm uses inverse kinematics to grab the nearest brick and drop it in the bowl. Attempts that miss, or that bump another brick, are thrown away. Each one that works is saved as joint positions, commands and both camera views at 30 Hz.

**Policy.** ACT with a ResNet-18 image encoder. It takes the six joint positions and two 640×480 images, and predicts the next 100 joint commands. At run time it predicts a new chunk on every step and blends the overlapping ones (temporal ensembling), which removed most of the jitter.

**Compute.** Training ran on two GPUs of UF's HiPerGator cluster. On the real arm the policy runs at 30 Hz on a laptop GPU, with a typical control step of 18–24 ms.

## Three versions

| Version | Demonstrations | Steps | What happened |
|---|---|---|---|
| v1 | 500 | 50,000 | Memorized its training tables |
| v2 | 2,500 | 100,000 | Good in simulation, 2 bricks in 7 real runs |
| **v3** | 4,000, more realistic | 200,000 | **9 bricks in 8 real runs** |

- **v1 had memorized its tables.** It succeeded on 38 of 59 tables it had trained on, but only 13 of 58 new ones. Changing how often it replanned didn't fix that. Five times the data did: on the same 100 new tables, success went from 35 to 83.
- **v2 met a table it had never seen.** Its simulated tables were always brown, and the real one looks grey through the camera. On a real overhead image the planned grasp was about 41 mm off, against about 10 mm on a simulated image of the same scene. A color filter on the cameras helped, but v2 still closed too high on a blue brick and missed all 6 grabs.
- **The simulated motors were about 50 times too stiff.** The real arm sags when it reaches out: the fingertip sat 46 mm low at full stretch. I fitted the simulated motors by replaying commands logged on the real arm. On two runs kept out of the fit, simulated sag was 4.4 and 5.4 mm, against 4.4 and 5.1 mm measured.

## What changed in v3

I fixed the simulation instead of filtering the cameras:

- **Varied looks.** Most tables run from grey to brown and dark to light, and 10% are any color. Lighting, exposure, contrast, sharpness and noise change too.
- **A realistic arm.** It has the fitted motors, friction, delay and small calibration errors. The scripted arm has to correct for its own sag.
- **Unusual starts.** About 4 in 10 demonstrations begin with the wrist turned or the arm somewhere odd.
- **Recoveries.** About 1 in 4 begin just after a missed grab. The miss itself isn't recorded, because the policy would learn to copy it.

![Grid of 25 simulated demonstrations, each shown from the overhead and wrist cameras, with table colors from grey and brown to pink, purple and orange, and varied lighting, bricks and arm poses](./training-demos.jpg)

25 of the 4,000 v3 demonstrations, each seen by both cameras.

## Results

Simulation, with both policies on the same new tables and no camera filter:

| Start | v2 | v3 |
|---|---|---|
| Usual starting pose | 29/40 | **34/40** |
| Wrist turned to a random angle | 5/24 | **20/24** |

A run counts only if the brick nearest the arm ends up in the bowl. Six of v3's ten failures delivered a different brick.

Real arm:

| | v2 | v3 |
|---|---|---|
| Bricks in the bowl | 2 in 7 runs | **9 in 8 runs** |
| Camera filter | In 6 of the 7 runs | None |

The real runs aren't a controlled comparison: the layouts differed, and some runs had more bricks than others. In the longest v3 run I added bricks one at a time and moved one within reach by hand. v3 also missed a white brick, backed off and got it on a later try, which is what the recovery demonstrations were for.

## What still fails

- **Bricks close to the base.** The demonstrations only used bricks 19–37 cm away. One at 12 cm stalled two real runs. Repeating that in simulation gave 0/6 at 12 cm, and 6/6 with the brick moved out to 20 cm.
- **A tipped brick.** One red brick at 17 cm tipped over after two missed grabs, and the arm hovered above it.
- **Dark red on brown.** The policy ignored one red brick that was within reach. The same layout worked in 5 of 6 simulated tries, so I don't know the cause yet.

## What I learned

- **Test on new tables early.** v1's failure looked like a control problem until I compared tables it had trained on with ones it hadn't.
- **Run the same scene through both worlds.** Feeding the policy a real image and a simulated image of one scene showed which camera was causing the error.
- **Use real logs to fix the simulator.** A few recorded runs were enough to fit the motors, and holding two back showed the fit could be trusted.

## Next steps

Generate demonstrations with bricks from about 11 cm outward, more tipped-brick recoveries and darker reds, then retrain and run v2 and v3 on identical real layouts.
