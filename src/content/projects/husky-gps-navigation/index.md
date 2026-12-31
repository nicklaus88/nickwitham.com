---
title: "GPS Navigation on a Full-Size Husky A200"

summary: "Click a satellite map and a Clearpath Husky drives there. Dual EKFs,
  3D-lidar costmaps and Nav2, with true heading estimated from GPS Doppler
  because the magnetometer was unusable."

cover: "./cover.jpg"
coverAlt: "A Clearpath Husky A200 with a lidar, a camera mast and a GPS antenna
  driving through a parking lot at night, past a row of parked cars"

category: "research"
org: "Computer Vision and Sensing Systems (COVISS) Lab, UF"
role: "Navigation stack and simulation"
# TODO: confirm. This is the date of the first hardware notes in the repo.
dateStart: 2026-11-17

tags: ["ROS 2", "Nav2", "EKF", "GPS", "Lidar", "Sensor Fusion", "Clearpath Husky"]

featured: false

# Hidden from the live site until this is false.
draft: true

videos:
  - youtubeId: "NRgFDhXRKK0"
    title: "Husky A200 driving to a GPS goal picked on a satellite map"
---

## Overview

A bamboo-harvesting robot first has to get to the bamboo. This project gives a Clearpath Husky A200 that ability outdoors: I click a point on a satellite map and the robot drives there, avoiding obstacles, with no map built in advance.

It follows my [culm-orbit simulation](/projects/culm-orbit-sim), which handled the last few metres around a culm. This is the real robot covering the distance before that. In a parking-lot trial it drove to a goal 26 m away in 60 s, with no joystick input.

![Block diagram: wheels and gyro feed a local EKF, GPS feeds the heading node and global EKF, the lidar feeds voxel costmaps, and the map GUI feeds a goal relay. All four feed Nav2, which drives the motors through twist_mux](./architecture.png)

## How it works

**Two position estimates.** One EKF fuses wheel speed and gyro yaw rate into a smooth estimate that drifts slowly. A second adds GPS position and true heading, so it stays tied to the real world but can shift when GPS does. The path follower uses the smooth one. Goals and path planning use the global one.

| Sensor | What I use | What I ignore, and why |
|---|---|---|
| Wheel encoders | Forward and sideways speed | Yaw: skid-steer wheels slip in turns and over-reported a full loop by about 30° |
| IMU | Gyro yaw rate | Magnetometer heading: 30–100° off |
| Garmin GPS | Position, and velocity for heading | Any heading sample taken with a poor fix or while turning |
| VLP-16 lidar | The full 3D cloud, 0.15–0.99 m above ground | Ground returns, and anything taller than the robot plus a margin |

**Planning and control.** Nav2 plans with NavFn, replans once a second and follows the path with Regulated Pure Pursuit at 0.4 m/s. If it gets stuck it clears its costmaps, spins or waits. I removed Nav2's reverse recovery because the lidar can't see low obstacles behind the robot.

**Safety.** Every goal goes through a relay node I wrote, which refuses it if the heading isn't set, GPS is worse than ±2 m, or the goal is more than 45 m away. By default Nav2 publishes to a topic nothing listens to, so driving takes an explicit flag and a typed confirmation. The joystick and e-stop always override it.

## Problems I had to solve

**No usable compass.** The robot needs to know which way is north to follow a GPS goal, and the magnetometer couldn't tell it. A GPS receiver also measures velocity from Doppler shift, though, and when the robot drives straight, its direction of travel is its heading. My node compares that direction with the odometry yaw $\psi$ to get the offset between them:

$$\theta = \operatorname{atan2}(v_{north}, v_{east}) - \psi_{odom}$$

A 1-D Kalman filter tracks $\theta$ and lets it drift slowly between measurements. The node drops samples taken while turning, with a poor fix, or when GPS and wheel speed disagree. The cost is that the robot has to drive a few metres straight before it can navigate.

**The lidar's flat scan missed obstacles.** A single horizontal ring sits 0.42 m above the ground. In a cluttered indoor test it missed 47% of the obstacle cells that the full cloud saw within 5 m. I switched to the full cloud in a voxel layer, which also stops beams passing over a low object from erasing it.

**The robot reached its goal and wouldn't stop.** On the second goal it got within 0.2 m, by its own estimate, then kept turning until I cancelled. It was trying to match a final heading I didn't need, while its GPS-based position wobbled by about as much as the goal tolerance. I widened the tolerance to 0.4 m and dropped the heading requirement. I haven't tested that fix on the robot yet.

## Results

Two parking-lot runs, two goals each:

| GPS quality | Goal | Outcome |
|---|---|---|
| ±1.35 m | 25.9 m away | **Reached in 60 s** |
| ±1.35 m | 29.3 m away | Got there, never finished turning, cancelled |
| ±7.35 m | 6.7 m away | Reported reached, but raw GPS put it about 5 m away |
| ±7.35 m | 18.5 m away | Wandered for 162 s, cancelled |

![Two plots of the robot's path. With good GPS, the robot's estimate and raw GPS overlap all the way to both goals. With poor GPS they disagree by several metres and the second path loops without reaching its goal](./drive-track.png)

GPS quality decided everything. With a good fix, the estimate and raw GPS agree along the whole path. With a bad one, the heading estimate was wrong too, and the robot was confidently in the wrong place. "Reached" here means by the robot's own estimate: I had no ground truth better than the GPS itself.

## Next steps

Repeat the drives with the goal fix, then move from the parking lot to the bamboo. I've started a simulated bamboo grove in Isaac Sim to tune against first. The rows there are about 7.6 m apart, so ±1.35 m GPS can pick the right alley, but the lidar will have to do the work of staying in it.
