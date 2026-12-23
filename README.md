# Neon River (three.js)

A boatman poles his skiff down a black river at night, between two banks of bare trees veined with light: cyan on the left, magenta on the right. A great glowing ray flies over him with a long ribbon of light for a tail, moths gather ahead of his lantern, and three fish keep pace with the boat and leap beside it.

## [See it live in your browser →](https://iamtechartist.github.io/threejs-neon-river/)

Nothing to install. Open the link and press Enter (or Enter without sound).

[![A boatman in a straw hat poles a lantern-lit skiff down a dark river between trees veined with cyan and magenta light, while a great glowing ray flies overhead. Click to see it live.](docs/preview.jpg)](https://iamtechartist.github.io/threejs-neon-river/)

MIT License · by [Techartist](https://iamtechartist.com/)

## Controls

- **River, Boat, Ray, Water, Above, Tour** (or keys `1` to `6`): the views. Tour goes down the river by itself.
- **Drag** to look around, scroll or pinch to move closer.
- **Ray** button on the right (or `R`): call the ray down to the water. The forest lights up where its wing touches.
- **Click or tap the water** to send rings across it.
- **Sound button** (or `M`): sound on and off.

Add `?skip` to the address to go straight in without the loading screen, with the sound off.

## How it works

- **The endless river** (`src/world.js`): the boat never moves. Everything on the banks knows its place along 220 m of river and is drawn where that place is now. It is all laid out on a straight river, then bent round a wide curve in the shaders.
- **The trees** (`src/trees.js`): two models drawn many times, with lines of light traced over their bark, fine twigs built in code, and golden threads that drip light into the water.
- **The ray** (`src/ray.js`): its wings are bent in the vertex shader by a wave that runs from the body to the tips. The tail is one ribbon laid along the path the ray has flown.
- **The fish** (`src/fish.js`): built in code and steered by forces. The body follows the path its nose took, so a leaping fish bends over the top of its arc and goes back in nose first.
- **The splash** (`src/spray.js`): drops with weight and drag that ring the river where they land, and bubbles under the surface.
- **The water** (`src/water.js`): a mirror picture of the night drawn into long streaks, and a small wave simulation that the hull, the pole, the fish and your pointer all disturb. The boat's wake comes out of the simulation.
- **The mist** (`src/world.js`): worked out in the shaders along each line of sight, not drawn as sprites.
- **The glass buttons** (`src/glass.js`, `src/post.js`): the last step of the picture bends the scene behind each button like thick glass.
- **The sound** (`src/sound.js`): made in code with Web Audio.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm run build      # static files in dist/
```

It needs Node 20.19 or newer. It uses three.js 0.188 and Vite, and nothing else. It runs on WebGL 2, so any current browser will do.

## Credits

The boat, the boatman, the lantern, the ray and the trees were modeled in Tripo. The boatman was rigged and animated in Blender.

## License

MIT, see [LICENSE](LICENSE). It covers the code and the 3D models: use them, change them and ship them, in personal or commercial work. Keep the license file with any copy you pass on.

The loading screen in `index.html` and the icons in `public/` carry the Techartist name and logo. Put your own in when you publish something built on this.
