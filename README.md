[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.21843046.svg)](https://doi.org/10.5281/zenodo.21843046)

![KineMech: planar mechanism kinematics, dynamics and synthesis](og-image.png)

# KineMech

KineMech is a free, open-source tool for planar mechanisms. It runs in your
browser. You can draw a linkage, calculate its motion and forces, simulate it
under applied loads, synthesize a mechanism, or design cams and gears.

Use it at **[kinemech.app](https://kinemech.app/)**. No installation or account
is needed. The current version is **7.0.0**.

The app has four tools:

| Tool | What it does |
| --- | --- |
| **Analyzer** | Calculates position, velocity, acceleration and joint forces for one or more inputs, and simulates motion under applied torque or force. |
| **Synthesizer** | Finds four-bar, offset slider-crank and six-bar mechanisms for prescribed motion, paths, functions, quick return and dwell. |
| **Profiler** | Designs plate, cylindrical and linear cams from follower motion programs, and models the follower's elastic response. |
| **Gears** | Designs involute gear pairs and solves fixed-axis and planetary gear trains. |

Designs pass directly between the tools. A synthesized linkage opens in the
Analyzer. A traced joint path goes to the Synthesizer. The Profiler supplies
cam profiles, and Gears supplies tooth designs for gear meshes and planetary
sets.

![Jansen walking linkage in KineMech](jensen.gif)

## Analysis

Draw a mechanism from pin joints, sliders on straight or curved guides, gears,
planet gears, racks, belts, chains, rotating slots and cam-follower pairs. Links
can join two, three or more joints, and a mechanism can have several loops. A pin
can ride slots in two links at once, as where two slotted links cross. The solver
checks degrees of freedom before solving and reports input limits and singular
positions. It also names any constraint that repeats another, so you can remove
it before choosing inputs.

Position, velocity and acceleration are calculated from the mechanism's
constraint equations. You can inspect the vectors, draw velocity and
acceleration polygons, and plot results over a crank revolution. A plain
pin-jointed four-bar also gets a Grashof classification and minimum and
maximum transmission angles.

Measurements read an angle, a distance, a horizontal or vertical offset, or
a point's distance from a line, live as the mechanism moves, and can be
plotted. Each moving joint has a velocity and an acceleration hodograph in
the plot list, and traced paths can show their evolutes. Pin up to eight
poses on the canvas to compare positions during playback.

The instant center of every pair of bodies is listed and drawn, and
constructed step by step by Kennedy's rule beside its linear graph. The same
tab gives the velocity of slip at each sliding and cam contact, the velocity
ratio and mechanical advantage between the input and an output point, the
fixed and moving centrodes of a pair, and the jerk of every joint and link.

### Racks, planet gears, belts and curved guides

A pinion on a fixed shaft can mesh with a rack, which is a grounded slider or
is cut into a moving link. A stop may come only after several turns of the
pinion. The play bar, the results and the plots then read the full angle.

A gear on a moving pin is a planet, and the link that joins its center to the
other gear's is the carrier. Each gear turns with one link, or the frame holds
it. A sun, a planet and a ring are edited as one set: a change to one radius
sets the other two, and the card gives the speed ratio and checks the tooth
counts. The Analyzer solves one planet, so its tooth forces are for that planet
carrying the whole load.

A belt or a chain joins two wheels on separate shafts. An open belt and a chain
turn both wheels the same way. A crossed belt turns them opposite ways. One wheel
can ride a moving pin, as in an arm whose belt keeps its hand level. The card sets
the radii, the ratio and the initial tension. The force analysis gives the pull in
both sides, the load on the shaft and the friction the belt needs. It also says
when the slack side goes loose, and how much initial tension prevents it. The belt
does not stretch or slip.

A slider can ride a curved guide fixed to the frame: an arc through three
points, or a smooth curve through more. As an input, it is read by its distance
along the guide.

### Programmed inputs

A mechanism needs one input per degree of freedom. For two or more, choose
**Program motion** on the Drive step and give each input its own motion over
time. Draw each program as points on a plot, type them into a table or paste
them. The segments between points can be smooth splines, constant velocity
or any of the cam motion laws. In the Analyzer, you can also set the speed
and acceleration at any point.

**Add an input** sorts the choices into link angles, relative angles,
sliders and joint coordinates. Any moving link's angle can be an input, and
so can a slider's travel on a fixed rail or in a moving slot. A link that
touches no fixed pivot is read by its angle from the horizontal, and its input
torque is a couple braced against the frame. Two moving links that share a pin
can be driven by the angle between them, as at an elbow. That motor applies
equal and opposite torques to the two links. The same angle can be the single
input of **Prescribe motion** and **Apply torque**.

A slider in a moving slot is read by its travel along the slot. Its input force
acts like a hydraulic cylinder: it pushes the slider along the slot and pushes
back equally on the slotted link. A pin in two slots can be driven along either
slot or both.

A moving joint can also be driven by its x or y coordinate from the sketch
origin, or by both, as a plotter drives its pen. On Solve, the axes show by
default and a panel in the canvas corner reads each driven coordinate.

The Analyzer walks the whole period and reports each input's torque or
force. If the mechanism cannot assemble partway, it says when and why. For
two inputs, the reachable-input map shows which pairs of readings the
mechanism can reach, with the programs' path drawn on top, so you can drag
the points back inside. A program that repeats each period can go to the
Profiler as the motion of a cam. **Simulate** still takes a single input.

### Forces and balancing

Enter mass, moment of inertia and center of gravity for each moving link.
With the motion prescribed or programmed, kinetostatic analysis calculates
the joint reactions and the torque or force each input needs to produce it.
Gravity, point forces, applied torques, linear and torsional springs,
dampers and flywheels can be included. Gravity can point in any direction,
and a point force can stay fixed in the drawing or turn with its link.
Contacts are frictionless.

A spring can have a constant rate or read its force from a table of stretch,
for a progressive spring, a bump stop, a gap, or a spring that only pulls. A
torsion spring's table is moment against angle.

The results include an exploded free-body diagram, force and torque plots,
shaking force and peak reactions. For conjugate cams, the analysis shows
which cam carries the load and where the load transfers between them. A pin
that rides two slots appears as its own body, with the force from each slot. A
spring or damper shows its force on each body it pulls or pushes.
To read the forces and moments on one body, pause, turn on the magnifier button
and hover over a joint of the free-body diagram.

Gears, belts and chains can need several input turns before the mechanism
repeats. A 3:1 belt needs three. The plots, peaks, CSV, flywheel size and
balancing then cover all of those turns. If the ratio does not repeat within 32
turns, the results cover the first 32 and say so. A torsion spring on a turning
shaft winds up over these turns, and its moment grows.

The Balancing tab places counterweights on any moving links to minimize the
shaking force, or checks counterweights you place yourself, and compares the
shaking force, shaking moment, input torque and bearing loads before and
after. A plain four-bar gets the classical loop-closure balance and a
slider-crank its primary and secondary forces. You can trade shaking force
against shaking moment, and split the crank's counterweight between two
planes so that it adds no rocking couple. The force locus plots the shaking
force over a turn, and the harmonic orders table splits the shaking force and
moment by order.

### Forward dynamics

To calculate motion under applied loads, choose **Apply torque/force** on
the Drive step. The input effort can be zero, constant, a DC motor law, a
speed controller, a harmonic (a mean plus a sinusoid), or a table over time
or input angle. Point loads and couples can follow their own tables, such as
a gas force on a piston.

Press **Simulate** to calculate a run. The results include:

- Playback and a slider for inspecting the mechanism at any retained time.
- Plots of motion, input effort, reactions and element forces against time.
- Kinetic and potential energy, input work, damper losses and energy balance.
- CSV export of the run and a GIF with frames evenly spaced in time.

The simulation maintains loop closure by solving the mechanism's position
during integration. It stops at a follower jump, change point or input limit
and reports the event. An optional continuation follows another turning link
through an input limit.

A flywheel can be sized from the constant-speed force cycle for a chosen
speed fluctuation, then checked in a simulation. Energy balance provides a
check on the run; convergence should be checked with a smaller step or
tighter tolerance.

The **Vibration** results tab linearizes the mechanism about its rest
position, for small motions. It reports the natural frequency, damping
ratio and damped period, and the steady response to a harmonic effort.
**Release and simulate** checks the linear period against a simulated run.
The tab also lists every rest position over the input's range, stable or
unstable, and moves the input to the one you click.

Set the drawing's length unit to m, cm, mm, in or ft. Switching from one set
unit to another converts the drawing, so a 5 m rail becomes a 5000 mm rail.
Mass is in kg, inertia in kg·m², force in N, torque in N·m and linear spring
stiffness in N/m. If no length unit is set, force analysis assumes one
drawing unit is one meter.

## Synthesis

The Synthesizer finds a mechanism from the motion you need. Results can be
animated, exported as a GIF and opened in the Analyzer. Grashof condition,
transmission angle, and circuit, branch and order defects are checked where
applicable.

**Motion generation.** Specify two, three or four coupler postures using a
point and an angle or two points. Moving pivots can be changed to obtain
another linkage for the same motion. Two-position synthesis allows ground
pivots on perpendicular bisectors, prescribed link rotations and a rocker
output. Three-position synthesis also accepts fixed ground pivots or
prescribed crank and rocker rotations. A driver dyad can turn a rocking
input into a six-bar driven by a full-turn crank.

**Path generation.** Specify three to twelve precision points. With three or
four, each point can carry a coupler orientation and a crank angle, and
**Solve free choices** searches the remaining geometry for a suitable
linkage. It also handles five points without crank angles. Five points with
crank angles leave a finite set of exact linkages, which **Pick best
solution** ranks. Six to twelve points need a crank angle at each, and **Fit
the points** matches them by least squares.

To fit a whole curve, import a `.kinepath` file or `x,y[,theta]` CSV, send a
traced path from the Analyzer, or draw one on the canvas from spline, line
and arc segments. Each drawn segment can also take a crank angle. **Match**
fits a four-bar, matches the crank angles too when you set them, and reports
RMS and maximum path error, with the largest miss marked. The searches are
deterministic.

**Function generation.** Specify three, four or five precision points, with
optional Chebyshev spacing. The solver uses Freudenstein's equation, ranks
multiple solutions and reports structural error over the domain. **More**
fits 6 to 24 points by least squares and reports the error at each point.

**Quick return.** Design an offset slider-crank, four-bar crank-rocker,
drag-link six-bar or Whitworth six-bar for a required time ratio. The achieved
ratio, stroke and swing are measured over a crank revolution and compared
with the inputs.

**Dwell.** Find a Stephenson III six-bar with one or two approximate holds
per revolution. The result reports the achieved hold windows and output
swing.

Four-bar motion, path and function results can show the two Roberts–Chebyshev
cognates that trace the same coupler curve. Motion and path generation can
also show construction geometry, coordinates and angles.

## Cam design

Build a follower motion program from rise, dwell and fall segments. Each
segment can use uniform, parabolic, simple harmonic, cycloidal, modified
trapezoid, modified sine, or 3-4-5 and 4-5-6-7 polynomial motion. The program
is checked against the fundamental law of cam design. You can also edit the
motion as points on a plot with a table, the same editor the Analyzer uses
for programmed inputs.

The Profiler supports plate, cylindrical and linear cams. Plate followers
can be knife-edge, roller, flat-faced or spherical-faced, mounted in-line,
offset or pivoted. Results include displacement, velocity, acceleration and
jerk charts, graphical construction, pressure angle and undercut checks.
Flat-faced followers are checked for concavity that they cannot follow. If a
program's acceleration jumps, the jerk there is unbounded, and the peaks table
reads ∞.

Before there is a program, the canvas shows the follower at rest on the base
circle and marks the dimensions you can set. The cam is drawn once the program
makes a full turn.

A cam profile can be sent to the Analyzer for contact-force analysis and
simulation. Cams and gears can share shafts, and one cam can drive several
followers. Followers of different types can ride the same profile, with
their motion calculated from contact. A conjugate cam can hold a follower
from the other side without a return spring.

The Analyzer can also send a joint's or link's motion to the Profiler as a
program. Imported programs are fitted with a Fourier series before profile
generation. While a cam is redesigned, its other followers and conjugate cam
are shown as references. Profile CSV includes the conjugate profile when
present.

### Follower dynamics

To model the follower's vibration, tick **Model the follower's elasticity**
in the Profiler. The follower becomes a mass on an elastic follower train,
held to the cam by a preloaded return spring, with damping.

The **Follower dynamics** tab shows each result beside the rigid follower's:

- Peak acceleration, contact force and the preload needed to keep contact.
- The vibration left after each rise and fall, and where it settles.
- Where the follower leaves the cam, and the speed at which it first jumps.

The **Follower** charts compare the commanded and actual motion and the
contact force. The **Spectrum** chart compares the motion laws by the
vibration one move leaves. Problem 10 is a worked example.

## Gear design

Gears supports external, internal and rack involute meshes. Choose 20°, 25°
or 14.5° full-depth teeth, 20° stub teeth, or a custom pressure angle.
Profile shift is available for external gears and pinions against a rack.

External tooth roots and undercut are generated from a rolling rack cutter.
Internal gears use analytic flanks and schematic roots. Results include
operating pressure angle, center distance, clearance, top land, contact
ratio, interference and the minimum shift to remove undercut. **Run the
pair** checks sampled tooth outlines for overlap over one tooth pitch.
Designs export as CSV and PNG.

Simple, compound, planetary and custom trains use a Willis-equation solver,
with a table for each carrier. The solver reports missing, redundant or
contradictory speed specifications. Planetary checks include fit, neighbor
clearance and, for simple sets, assembly. Ideal member and frame torques can
be calculated from one specified torque when the static problem is
determinate.

Use **Open in Gears** on an Analyzer mesh to design its teeth. **Use in
Analyzer** returns the tooth counts and pressure angle at the existing
centers. A rack and pinion also returns its pitch radius. A planetary set with
one planet size opens whole in the planetary view, and its tooth counts return
to all three gears. Profile shift is not reproduced in the Analyzer's tooth
drawing.

## Getting started

Choose a tool on the start page. Each card has a small drawing of a mechanism the
tool can make. You can also start from an example: **Worked examples** is on the
start page and in each tool's "···" menu. Each example has a short description and
a picture drawn from its own data. Your design stays as it is until you load one.

The Analyzer has thirty-seven examples. They cover linkages, sliders and quick
return, gears, belts and racks, cams, forces and motion, balancing, joint motors
and programmed inputs. They include:

- A Jansen walking linkage, a radial engine and a falling four-bar.
- An engine with a gas force and flywheel, and a suspension on a progressive
  spring.
- Rack-and-pinion steering, a planetary gear set with a held ring, a crank driven
  through a belt, and an arm whose belt keeps its hand level.
- An overhead door on a curved track, and a pin in two crossed slots that traces a
  figure eight.
- A five-bar plotter that draws a rounded square, a two-link arm driven at its
  shoulder and elbow, and a lever raised by a hydraulic cylinder.

Every tool has undo and redo, and a light or dark theme. The tools also work
by touch on phones and tablets: drag to pan and pinch to zoom. On a phone,
turn it sideways for room for the canvas and both side panels.

The Analyzer has five steps:

1. **Topology:** place joints, connect links or spring-damper elements, and
   choose the ground joints. A pin can ride a slot in one link or in two. Gears,
   pinions, pulleys and cams can be placed by clicking, or by typing a center and
   radius.
2. **Geometry:** set dimensions and length units. To trace an image,
   calibrate it using two points and a known distance. Gear and cam cards
   open their design tools.
3. **Elements:** enter mass, inertia and center of gravity for every moving
   link before force analysis or simulation. Set spring, damper and flywheel
   properties here.
4. **Drive:** choose how the mechanism is driven. Prescribe one input's
   motion, program every input over time, or apply a torque or force. Add
   gravity, point loads and couples as needed.
5. **Solve:** animate and inspect motion, polygons, free-body diagrams,
   forces and plots. In effort mode, press **Simulate** to calculate a run.

## Saving and export

| Format | Contents |
| --- | --- |
| `.kinemech` | Mechanism geometry, roles, drive and simulation settings, dimensions, units, calibration and an embedded background image. |
| `.kinepath` | Path points, optional crank angles and closure information. Drawn paths retain their editable points and the segment between each pair (spline, line or arc). |
| `.kinemotion` | Follower displacement and derivatives against cam angle, with closure and translation or rotation information. A Profiler export also carries the cam design and its follower dynamics settings. |
| `.kinegears` | Gear pairs or trains, tooth systems, profile shifts and known speeds. |

Older mechanism and gear documents remain readable. A saved simulation
contains its settings; the run is recomputed when needed. Path and motion
programs can also be imported as CSV.

Each tool autosaves separately in the browser. After a crash or refresh,
the last snapshot is offered as a download. A second tab of the same tool
is locked to prevent competing writes. If the browser blocks storage, the
app reports that autosave is unavailable; save to a file before closing.

To share a design, choose **Share link** in any tool's "···" menu. It creates
a short address, and anyone with it can open the design. The dialog says
what will be stored before you create the link, and a reference image is
always left out. Links expire after 7 days, but anyone who opened one can
save a copy that stays.

Plots and simulation runs export as CSV. Joint CSV includes the velocity
and acceleration components, and measurement CSV includes each reading and
its rate. The Profiler exports profile coordinates and, with the follower
modeled, its response and the vibration spectrum. Gears exports its results.

All four tools save the drawing as a PNG. Choose **Save** or **Export** in the
"···" menu, then **Drawing (PNG)**. The image shows the current view, without the
grid. All four tools also export animated GIFs. Analyzer GIFs and PNGs include
the velocity and acceleration polygon panel when it is open.

## Feedback

To report a problem or request a feature, choose **Send feedback** in any
tool's "···" menu. The dialog shows everything it will send before you press
**Send**: your description, an optional email for a reply, the tool and
version, and your browser and screen size. You can attach the design you
have open; a traced reference image is always left out. If a tool crashes,
its error screen offers **Report this crash**.

## License

KineMech is released under the [MIT License](LICENSE).

## Citation

If you use KineMech in research or teaching material, please cite its Zenodo
DOI: [10.5281/zenodo.21843046](https://doi.org/10.5281/zenodo.21843046).
[CITATION.cff](CITATION.cff) contains the citation details for version 7.0.0.
