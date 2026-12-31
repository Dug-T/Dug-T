# Nae Wings GP

*Grand Prix racing as it was in the sixties.*

Four hundred horsepower, four narrow tyres, nae wings. Race up to 20 people in the browser, or robots who drive exactly the same cars as you do. It is a tribute to the great Grand Prix simulators of the late nineties. Every team, driver, sponsor and place name is made up.

Open `nae-wings/index.html` from any web server (GitHub Pages works). Nothing to install: Three.js is in `lib/`, and every car, tree, circuit and noise is made in code.

## Ways to play

- **Race online.** Up to 20 on the grid. Pick an open race from the list, or host one and send the link. Robots fill as many of the empty places as the host likes. Points add up from race to race. If you arrive during a race you watch it, and you're in the next one. There is chat, and voice if you turn the microphone on.
- **Single race.** Up to 19 robots, from Sunday drivers to world champions.
- **Season.** All thirteen circuits, nine points for a win, kept on your device.
- **Practice.** You, the road and the clock.

After a race, or from the pause menu, **Replay** plays it back from the trackside, the helicopter or any car.

## The circuits

| | | Length | A good lap in 1967 |
|---|---|---|---|
| Highveld Ridge | South Africa | 4.09 km | 1:28.3 |
| Port Azure | the Riviera | 3.15 km | 1:27.6 |
| Zeeduin | the Netherlands | 4.19 km | 1:24.6 |
| Bois-Noir | Belgium | 14.10 km | 3:28.1 |
| Côte des Chênes | Normandy | 6.54 km | 1:56.1 |
| Thornfield Aerodrome | England | 4.71 km | 1:25.3 |
| Schattenwald | the Eifel | 22.81 km | 8:04.1 |
| Maple Hollow | Ontario | 3.96 km | 1:22.4 |
| Parco Veloce | Lombardy | 5.75 km | 1:28.5 |
| Hemlock Glen | New York | 3.70 km | 1:05.5 |
| Valle del Sol | Mexico | 5.00 km | 1:47.6 |

The shapes are drawn from memory in the spirit of the real ones, not surveyed.

## The cars

Lomond 67 (V8), Condor V12, Scarlatti 312, Wallaroo BT (V8), Albion H16, Kingsway T81, Hayate RA (V12), and the Wallymobile GP, entered by Wallyman Racing. The Wallaroo is the one to learn in.

## Controls

| | Keys | Xbox | PlayStation |
|---|---|---|---|
| Steer | A D or arrows | Left stick | Left stick |
| Go and brake | W S or arrows | RT and LT | R2 and L2 |
| Gear up, down (if manual) | automatic | RB, LB | R1, L1 |
| Look about | Z X, B behind | Right stick | Right stick |
| Camera | C | Y | △ |
| Back on the road | R | D-pad down | D-pad down |
| Who is where | Tab | View | Create |
| Pause | P or Esc | Menu | Options |
| Talk, online | T | | |

**Steering wheels** work in desktop browsers, with pedals, clutch, paddles and a stick shift. Common Logitech wheels are guessed. For anything else, *Options → Set up a steering wheel* asks you to turn and press things one at a time. **Force feedback** is a trial, for the Logitech G25, G27, G29 and Driving Force in Chrome or Edge.

**Gears** are automatic. *Options → Gears → Manual* hands them to you on a controller or a steering wheel. To reverse, stop and keep braking.

On a phone, slide a thumb on the left to steer and use the pedals on the right.

**Help with driving** starts at 1967: nothing at all on a controller or a wheel. Keys and touch keep some, because their pedals are all or nothing. *Options* and the race setup have Rookie (no wheelspin, no locked brakes) and Club racer for an easier time.

## How it drives

Each car is a stiff body on four sprung wheels, worked out 500 times a second: tyres that build up grip as they slip and lose it gently past the peak, weight moving about, springs, dampers and anti-roll bars, a real clutch, gearbox and limited-slip differential, tyre warmth, fuel weight, thin air at altitude and a tow behind other cars. The garage changes springs, bars, ride height, camber, toe, tyre pressure, differential, final drive, brake balance and fuel. Its springs and bars are wheel rates.

## Practice, qualifying, race

Every race starts with a practice session, where nothing counts, and then qualifying, where each driver's best lap decides the grid. You choose how many minutes each one lasts, or none, and how many laps the race is. There is always time for a lap. When time runs out, everybody finishes the lap they are on. Pause to end a session early (online, the host does that for everybody).

With *Crashes do damage* on, a blown engine, two wheels gone or one huge crash puts you out of that practice, qualifying or race. You can watch the rest or move on, and you get a fresh car for the next part. With one wheel gone you can still limp to the pits.

Online, somebody who turns up during practice or qualifying watches until the next part and then joins in.

## Pits, tyres and damage

The pits are the concrete lay-by on the right, just before the line. Pull in and stop anywhere in it, and the mechanics fill the tank, change worn tyres and put lost wheels back. Press the throttle to leave early. Robots stop too when they need to.

The four little tyres on screen show each one's warmth (blue is cold, green is right, red is too hot) and how much rubber is left. Worn or overheated tyres grip less. Beside them is the fuel, and how many laps it will last. *Tyre wear and fuel use* goes from none, through real, to twelve times real, so that short races can have stops as well.

With *Crashes do damage* on, a hard knock against a barrier or another car may take a wheel off: the harder, the likelier. With one gone you can limp to the pits, or be put back on the road and wait for the mechanics. Two gone and that session is over for you.

## Racing online

There is no server of ours. Races are listed through a free public message service, and browsers link straight to the host's where networks allow. The host's browser runs the race, so its page has to stay open. Everybody drives their own car and works out only their own bumps.

## Version history

- **2.7** The front wheels turn further, and a stick or key can use all of it once the tail is well out, so big slides come back sooner. A new trailer: the Wallymobile starts last.
- **2.6** The Lomond 63, a ninth car and the one everybody starts in: a slim 1.5 litre car of 1963 with half the power, soft springs on long travel and narrow tyres. Its numbers were researched, and its garage is built round them. Robots drive the same car against you, in ten colours. Your own pick of car is kept from here on.
- **2.5** The garage has real units, metric or imperial, with five steps for each setting, and the car really has every number it shows. New: ride height, tyre pressure, camber, toe, and a differential with preload and separate locks under power and off the throttle. The differential now reaches the lock it is set to. Old setups move to the nearest step.
- **2.4** Slides can be caught with every help at zero. A spinning tyre keeps more of its cornering, tyres peak later and let go more gently, and the car is slower to swap ends. Sawing at the wheel still ends badly. G shows what every tyre is doing, with its curves. All the handling numbers are in `js/handling.js`.
- **2.3** A new trailer, filmed on Magnificent with the new engines: Monacoid, Autodromo Fulmine and the rain, and the Wallymobile still wins from pole.
- **2.2** Autodromo Fulmine, a thirteenth circuit, traced from a map of a famous fast one as it was in 1967, with its old banking. Mirrors never freeze on a device that is struggling, and the glass sits properly in its rim. Smoother reflections in the wet.
- **2.1** Choose how long practice and qualifying last. A blown engine, two wheels gone or a huge crash puts you, or a robot, out of that session.
- **2.0** Menus opened during a race scroll with a finger again.
- **1.9** New engine sound, tuned by measurement to a film of an engine simulator the owner chose: deeper, rougher, and it burbles and pops off the throttle.
- **1.8** Monacoid, a twelfth circuit: up to the casino, down to the hairpin, under the hotel, along the harbour and round the swimming pool. The season has twelve rounds.
- **1.7** Rain: a slippery road with puddles that can float a tyre, spray, umbrellas, and robots who drive to suit it. Choose it before a race or online; some rounds of a season are wet, and wet best laps are kept apart. The lap after the flag no longer changes the results. On an iPhone, *Full screen* on the title page shows how to put the game on the home screen, where it fills the screen.
- **1.6** Faster everywhere, most of all on phones and with a full grid: car shadows, mirrors and the sky no longer do work that nobody sees.
- **1.5** The copyright line links to Douglas Thomson's Facebook page.
- **1.4** At Magnificent the crowds are real people who wave, in the stands and behind the fences, fallen leaves lie by the road, and hot air shimmers over long straights. Copyright line on the title screen.
- **1.3** *Magnificent*, a finer graphics level for fast computers: real blades of grass that the wind moves, a sharper picture, heaped and wispy clouds, bigger mirrors, detailed trees further off, and trackside cameras with a proper lens. Trees and braking boards tidied at every level.
- **1.2** A computer that lists more than one game controller no longer confuses the game: it follows the one you press. *Options → Check the controller* shows what the browser can see. *Options → Show frames a second* puts a counter on screen. Replays glide instead of juddering. Cloud shadows drift over the land, the road has more texture and shine, shade is less blue, and the paint reflects trees or houses.
- **1.1** A trailer.
- **1.0** Engines can be broken. Hold one against the limiter, change down far too early or hole the radiator in a crash, and grey smoke comes from the exhausts, then great billows, then it explodes. Ease off, or let the pits mend it.
- **0.9** The clutch works itself at every level (a steering wheel with a clutch pedal can still take it over). Manual gears on a controller no longer need the clutch, quick taps always count, and *Options → Set the gear buttons* takes any two buttons. With both front wheels gone the steering is dead and the car grinds to a halt. A browser can no longer mix files from two versions. The game is now called Nae Wings GP, and search engines are asked to leave it alone. The starter waves a chequered flag at the finish.
- **0.8** Practice and qualifying before every race: single races, the season and online. Your best lap in qualifying sets your place on the grid.
- **0.7** The game was called Nae Wings F Wan.
- **0.6** The game was called Nae Wings F1. Help with driving starts at 1967. Skies: misty mornings, golden evenings and overcast days as well as fair ones, picked to suit each circuit or chosen by you. Grass creeps over the road's edges, firs have real boughs, wheels blur at speed, leaves fall, birds wheel about, exhausts pop, and the windscreen has seen some flies.
- **0.5** Manual gears for controllers, off until you choose it in Options: LB is down and RB is up (L1 and R1 on PlayStation). LT brakes, then reverses. Keys and touch are always automatic.
- **0.4** Pit stops for fuel, tyres and repairs. Tyres heat up, wear out and show it. Hard knocks can take wheels off, for robots too. Cars, trees and grass keep their full detail much further away. Richer scenery and light: farms, parked cars, telegraph poles, sheep, flowers, deeper woods, marshals, an airship, worn roads, soft shade, cloud shadows and shafts of sun.
- **0.3** Everybody starts on Splendid graphics, phones too. Options has three lighter levels.
- **0.2** The picture keeps still while you steer: no zooming with speed, no swinging into bends unless you ask for it in Options, and two thumbs on a phone can't zoom the page.
- **0.1** The first one: eleven circuits, eight cars, 20-player online races, robots, season, practice, garage, replays, controllers, steering wheels and touch.
