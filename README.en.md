# GULLY SIX - unofficial visual upgrade

> Korean README (detailed, with screenshots): [README.md](README.md)

> **Unofficial fan project.** This is an independent, unofficial enhanced build of **GULLY SIX**, a
> game by **Parikshit Khanna** (original: https://github.com/pkhanna123/desi-arcade). All rights to
> the original game, its name and its branding remain with the original author. This repository is
> not affiliated with or endorsed by him, and it will be made private on request.

Street cricket in a Mumbai-style lane. Point at anything in the gully, tap as the ring closes, and
hit it: windows, water tanks, matkas, the neighbour's TV dish.

**Play:** https://sigco3111.github.io/gully-six/

## What this build changes

Game rules, scoring and content are untouched. The work here is presentation:

- Golden-hour lighting pass over the whole lane
- Plaster and grime materials on the lane walls, with a separate shader program per surface
- Facade detail: balconies with railings, window frames and awnings, steps, planters, painted signs
- Street props and a skyline of Mumbai bazaar blocks (CC BY 4.0 models, see CREDITS.md)
- Cartoon kid cast for the bowler and fielders (CC0 models)
- Preset looks: `?look=B` for the cooler evening grade

## Run it locally

It is a static site with no build step. Any static file server works:

```
node serve.mjs          # then open http://localhost:5173
```

`python3 -m http.server` works too, as long as it serves from the repository root.

## Credits

See [CREDITS.md](CREDITS.md). three.js (MIT), Baloo 2 / Teko / Rozha One fonts (SIL OFL),
Polyfork models (CC BY 4.0), Kenney mini characters (CC0).
