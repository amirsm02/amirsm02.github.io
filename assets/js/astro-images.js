window.astroGallery = (() => {
  "use strict";

  // Center coordinates are fractions of the image. Span is the apparent
  // diameter as a fraction of image width, including Saturn's tilted rings.
  const imageData = [
    {
      id: "moon",
      description: "Look for the peak inside Tycho near the bottom of the disk. Switch dates to see how the shadows change along the crater rim.",
      title: "Moon",
      category: "Solar System",
      src: "./astro/moon-2026-12-28-natural.jpg",
      enhancedSrc: "./astro/moon-2026-12-28-enhanced.jpg",
      // Use one zoomed disk diameter for all dates. The lunar angles (degrees)
      // describe the clockwise correction to north up and the fitted viewpoint
      // from 13 common craters, shared by both colors of each mosaic.
      zoomDiameter: 5149,
      framing: {x: .5, y: .5, span: .9173343, lunar: {northUp: -1.40242, lat: 1.9396, lon: 7.43228}},
      date: "2026-12-28",
      rank: 1,
      // Rounded illumination at the mosaic midpoints, using Pacific dates.
      details: `Date: 12/28/2026
Phase: Waning gibbous · 75% illuminated
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Mosaic: 4 panels, 405 frames per panel
Frames per region: 40 selected for sharpness
Exposure: 8 ms per frame
Gain: 235
Processing: The mineral view amplifies subtle color differences while preserving the brightness and detail of the natural view.`,
      previous: [{
        src: "./astro/moon-2026-natural.jpg?v=20261226-4",
        enhancedSrc: "./astro/moon-2026-enhanced.jpg?v=20261226-5",
        framing: {x: .5, y: .5, span: .93544004, lunar: {northUp: 13.8504, lat: -1.53731, lon: 4.61697}},
        date: "2026-12-25",
        description: "Bright rays fan out from Tycho across the southern highlands. Switch to the mineral view to see the blue and copper hues of the lunar plains.",
        details: `Date: 12/25/2026
Phase: Waning gibbous · 92% illuminated
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Mosaic: 4 panels, sharpest 5% per region
Frames per region: 30 in A, B and C, 21 in D
Exposure: 8.2 ms in A, C and D, 12.67 ms in B
Gain: 100
Processing: Both views use the same sharpened mosaic. The mineral view amplifies subtle color differences across the lunar surface.`
      }]
    },

    {
      id: "jupiter",
      description: "Cloud bands trace the atmosphere of the largest planet in our Solar System.",
      title: "Jupiter",
      category: "Solar System",
      src: "./astro/jupiter-2026-12-28.jpg?v=20261228-2",
      framing: {x: .498, y: .503, span: .77},
      planetSize: 220,
      date: "2026-12-28",
      rank: 2,
      details: `Date: 12/28/2026
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Gain: 220
Subs: 571 × 35 ms`,
      previous: [{
        src: "./astro/jupiter-2026-12-26.jpg?v=20261226-4",
        framing: {x: .502, y: .505, span: .661},
        date: "2026-12-26",
        details: `Date: 12/26/2026
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Gain: 220
Subs: 350 × 10 ms`,
      }, {
        src: "./astro/Jupiter.jpg",
        framing: {x: .495, y: .506, span: .346},
        date: "2025-11-10",
        details: `Date: 11/10/2025
Gain: 101
Offset: 50
Subs: 1000 frames
Scope: Celestron C8
Filter: None
FOV modifier: None
Distance: 39 lm`,
      }]
    },

    {
      id: "saturn",
      description: "Saturn’s rings cross the disk at a shallow angle, with a narrow gap visible on either side of the planet.",
      title: "Saturn",
      category: "Solar System",
      src: "./astro/saturn-2026-12-27.jpg",
      framing: {x: .502, y: .491, span: .77},
      planetSize: 220,
      date: "2026-12-27",
      rank: 2.5,
      details: `Date: 12/27/2026
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Gain: 263
Subs: 907 × 22 ms`,
      previous: [{
        src: "./astro/saturn-2026-12-25.jpg?v=20261226-4",
        framing: {x: .501, y: .509, span: .569},
        date: "2026-12-25",
        details: `Date: 12/25/2026
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Gain: 340
Subs: 200 × 10 ms`
      }]
    },

    {
      id: "mars",
      description: "A pale patch near the north pole stands out above a darker region on the left of the disk. Mars spanned just 24 pixels on the camera sensor.",
      title: "Mars",
      category: "Solar System",
      src: "./astro/mars-2026-12-28.jpg",
      framing: {x: .494, y: .512, span: .186},
      planetSize: 112,
      date: "2026-12-28",
      rank: 2.75,
      details: `Date: 12/28/2026
Scope: Celestron C8
Camera: ZWO ASI533MC Pro
Subs: 1,659 frames
Angular diameter: 9.93″`
    },

    {
      id: "sun",
      description: "Our nearest star, photographed through a solar filter.",
      title: "Sun",
      category: "Solar System",
      src: "./astro/Sun.jpg",
      framing: {x: .505, y: .492, span: .719},
      details: `Date: 04/18/2025
Gain: 101
Offset: 50
Subs: 2.5s (500 frames)
Scope: 150mm Newtonian
Filter: SVBony UV/IR Cut, Solar Filter
Distance: 8.3 lm`,
      date: "2025-04-18",
      rank: 3
    },

    {
      id: "hercules",
      description: "A dense gathering of stars fades outward from the bright core of this globular cluster.",
      title: "Hercules Globular Cluster: M13",
      category: "Globular Cluster",
      src: "./astro/M13 - Hercules Globular Cluster.jpg?v=20261031",
      details: `Date: 05/30/2026 (recorded stack date)
Capture date note: Exact acquisition interval could not be verified from the stack metadata.
Gain: 101
Offset: 50
Subs: 141x60
Scope: Celestron C8
Filter: None
Distance: 22,200 ly
Constellation: Hercules`,
      date: "2026-05-30",
      rank: 4
    },

    {
      id: "andromeda",
      description: "Dark dust lanes sweep around Andromeda's bright core, with its smaller companion galaxies M32 and M110 in the same field.",
      objects: "Andromeda (M31), M32, M110",
      title: "Andromeda and Companions: M31, M32 and M110",
      category: "Galaxy",
      src: "./astro/M31 - Andromeda Galaxy.jpg",
      details: `Date: 11/11/2025
Gain: 101
Offset: 50
Subs: 210x60
Scope: ASKAR FRA300 Pro
Filter: None
Distance: 2.5 Mly
Constellation: Andromeda`,
      date: "2025-11-11",
      rank: 5
    },

    {
      id: "whirlpool",
      description: "The Whirlpool's winding spiral arms reach toward its smaller companion, NGC5195.",
      objects: "Whirlpool (M51 / NGC5194), NGC5195",
      title: "Whirlpool and Companion: M51 and NGC5195",
      category: "Galaxy",
      src: "./astro/M51 - Whirlpool Galaxy.jpg?v=20261031",
      details: `Date: 05/31/2026 - 06/02/2026 (PDT)
Gain: Unknown (not retained in source master)
Offset: Unknown (not retained in source master)
Subs: 336x60
Scope: Celestron C8
Filter: None
Distance: 31 Mly
Constellation: Canes Venatici`,
      date: "2026-05-31",
      rank: 6
    },

    {
      id: "black-eye",
      description: "A dark arc of dust cuts across the bright central region of the Black Eye Galaxy.",
      objects: "Black Eye Galaxy (M64 / NGC4826)",
      title: "Black Eye Galaxy: M64",
      category: "Galaxy",
      src: "./astro/M64 - Black Eye Galaxy.jpg",
      details: `Date: 06/23/2026 - 06/24/2026 (PDT)
Capture date note: Dates supported by the 56 adjacent raw LIGHT frames; the stack does not retain an explicit input-file list.
Gain: 101
Offset: 50
Subs: 56x180
Scope: Celestron C8
Filter: None
Distance: 17 Mly
Constellation: Coma Berenices`,
      date: "2026-06-23",
      rank: 35
    },

    {
      id: "splinter",
      description: "Seen almost edge-on, this spiral galaxy becomes a narrow streak of light crossed by a dark dust lane.",
      title: "Splinter Galaxy: NGC5906/NGC5907",
      category: "Galaxy",
      src: "./astro/NGC5906 - Splinter Galaxy.jpg",
      details: `Date: 06/11/2026 - 06/13/2026
Gain: 101
Offset: 50
Subs: 180s
Scope: Celestron C8
Filter: None
Distance: 50 Mly
Constellation: Draco`,
      date: "2026-06-11",
      rank: 30
    },

    {
      id: "bodes-and-cigar",
      description: "Two neighboring galaxies share the frame: Bode's broad spiral disk and the slender Cigar Galaxy.",
      objects: "Bode's Galaxy (M81), Cigar Galaxy (M82)",
      title: "Bode's Galaxy and Cigar Galaxy: M81 and M82",
      category: "Galaxy",
      src: "./astro/M81 and M82 - Bodes Galaxy and Cigar Galaxy.jpg",
      details: `Date: 01/05/2024
Gain: 101
Offset: 50
Subs: 23x240
Scope: 150mm Newtonian
Filter: None
Distance: 11 Mly
Constellation: Ursa Major`,
      date: "2024-01-05",
      rank: 8
    },

    {
      id: "leo-triplet",
      description: "Three spiral galaxies show different faces to us, from the tilted disks of M65 and M66 to the edge-on NGC3628.",
      objects: "M65, M66, Hamburger Galaxy (NGC3628)",
      title: "Leo Triplet: M65, M66 and NGC3628",
      category: "Galaxy",
      src: "./astro/Leo Triplet.jpg",
      details: `Date: 03/22/2025
Gain: 101
Offset: 50
Subs: 21x180
Scope: 150mm Newtonian
Filter: SVBony UV/IR Cut
Distance: 35 Mly
Constellation: Leo`,
      date: "2025-03-22",
      rank: 9
    },

    {
      id: "sunflower",
      description: "Fine, patchy spiral structure surrounds the warm core of the Sunflower Galaxy.",
      title: "Sunflower Galaxy: M63",
      category: "Galaxy",
      src: "./astro/M63 - Sunflower Galaxy.jpg",
      details: `Date: Unverified
Capture details: Awaiting source records
Distance: 27 Mly
Constellation: Canes Venatici`,
      date: null,
      rank: 10
    },

    {
      id: "pinwheel",
      description: "A face-on view reveals the Pinwheel Galaxy's loose spiral arms and scattered bright knots.",
      title: "Pinwheel Galaxy: M101",
      category: "Galaxy",
      src: "./astro/M101 - Pinwheel Galaxy.jpg",
      details: `Date: 06/03/2026 - 06/04/2026
Gain: 101
Offset: 50
Subs: 343x60
Scope: Celestron C8
Filter: None
Distance: 25 Mly
Constellation: Ursa Major`,
      date: "2026-06-03",
      rank: 11
    },

    {
      id: "ngc2903",
      description: "A bright central region gives way to the curved spiral arms of this galaxy in Leo.",
      title: "NGC2903",
      category: "Galaxy",
      src: "./astro/NGC2903.jpg",
      details: `Date: 03/23/2025
Gain: 101
Offset: 50
Subs: 30x180
Scope: 150mm Newtonian
Filter: SVBony UV/IR Cut
Distance: 30.7 Mly
Constellation: Leo`,
      date: "2025-03-23",
      rank: 12
    },

    {
      id: "antennae",
      description: "Two interacting galaxies overlap in this distant pair in Corvus.",
      objects: "NGC4038, NGC4039",
      title: "Antennae Galaxies: NGC4038/NGC4039",
      category: "Galaxy",
      src: "./astro/NGC4038 - Antennae Galaxies.jpg",
      details: `Date: 03/23/2025
Gain: 101
Offset: 50
Subs: 60x180
Scope: 150mm Newtonian
Filter: SVBony UV/IR Cut
Distance: 45 Mly
Constellation: Corvus`,
      date: "2025-03-23",
      rank: 13
    },

    {
      id: "markarians-chain",
      description: "An arc of galaxies stretches across the Virgo Cluster, including M84, M86 and the interacting pair known as the Eyes.",
      objects: "M84, M86, the Eyes (NGC4435 and NGC4438)",
      title: "Markarian's Chain: M84, M86 and the Eyes",
      category: "Galaxy Cluster",
      src: "./astro/Markarian's Chain.jpg",
      details: `Date: 03/21/2025
Gain: 101
Offset: 50
Subs: 10x180
Scope: 150mm Newtonian
Filter: SVBony UV/IR Cut
Distance: 51.9 Mly (M86)
Constellation: Virgo`,
      date: "2025-03-21",
      rank: 14
    },

    {
      id: "perseus-cluster",
      description: "A field of distant galaxies surrounds Perseus A in the Perseus Galaxy Cluster.",
      objects: "Perseus Cluster (Abell 426), Perseus A (NGC1275)",
      title: "Perseus Galaxy Cluster",
      category: "Galaxy Cluster",
      src: "./astro/Perseus Galaxy Cluster.jpg",
      details: `Date: 01/05/2024
Gain: 101
Offset: 50
Subs: 32x200 + 45x120
Scope: 150mm Newtonian
Filter: None
Distance: 237 Mly (Perseus A)
Constellation: Perseus`,
      date: "2024-01-05",
      rank: 15
    },

    {
      id: "flaming-star",
      description: "Wisps of glowing gas and dust give the Flaming Star Nebula its curling shape.",
      title: "Flaming Star Nebula: IC405",
      category: "Emission Nebula",
      src: "./astro/IC405 - Flaming Star Nebula.jpg",
      details: `Date: 01/04/2024
Gain: 101
Offset: 50
Subs: 79x240
Scope: 150mm Newtonian
Filter: L-Ultimate
Distance: 1,500 ly
Constellation: Auriga`,
      date: "2024-01-04",
      rank: 16
    },

    {
      id: "tulip",
      description: "A flower-shaped cloud of glowing gas sits against the rich star field of Cygnus.",
      title: "Tulip Nebula: LBN168",
      category: "Emission Nebula",
      src: "./astro/LBN168 - Tulip Nebula.jpg",
      details: `Date: 06/25/2026
Gain: 101
Offset: 50
Subs: 186x180
Scope: Celestron C8
Filter: L-Ultimate
Distance: 6,000 ly
Constellation: Cygnus`,
      date: "2026-06-25",
      rank: 31
    },

    {
      id: "ngc6823",
      description: "The star cluster NGC6823 shares this field with the glowing gas and dark pillars of Sh2-86.",
      objects: "Open cluster NGC6823, emission nebula Sh2-86",
      title: "NGC6823 and Sh2-86",
      category: "Emission Nebula",
      src: "./astro/NGC6823 and Sh2-86.jpg",
      details: `Date: 07/03/2026
Gain: 101
Offset: 50
Subs: 112x180
Scope: Celestron C8
Filter: L-Ultimate
Distance: 6,000 ly
Constellation: Vulpecula`,
      date: "2026-07-03",
      rank: 32
    },

    {
      id: "pacman",
      description: "A dark notch cuts into this glowing cloud, giving the Pacman Nebula its familiar silhouette.",
      title: "Pacman Nebula: NGC281",
      category: "Emission Nebula",
      src: "./astro/NGC281 - Pacman Nebula.jpg",
      details: `Date: 12/27/2024
Gain: 101
Offset: 50
Subs: 43x240
Scope: 150mm Newtonian
Filter: L-Ultimate
Distance: 9,459 ly
Constellation: Cassiopeia`,
      date: "2024-12-27",
      rank: 18
    },

    {
      id: "crescent",
      description: "A delicate, curved shell of gas stands out against the stars of Cygnus.",
      title: "Crescent Nebula: NGC6888",
      category: "Emission Nebula",
      src: "./astro/NGC6888 - Crescent Nebula.jpg",
      details: `Date: 08/14/2024
Gain: 101
Offset: 50
Subs: 38x480 (?)
Scope: 150mm Newtonian
Filter: L-Ultimate
Distance: 5,000 ly
Constellation: Cygnus`,
      date: "2024-08-14",
      rank: 19
    },

    {
      id: "eastern-veil",
      description: "Fine filaments trace the eastern arc of the Veil, the expanding remains of an exploded star.",
      objects: "Eastern Veil (NGC6992 and NGC6995)",
      title: "Eastern Veil Nebula: NGC6992 and NGC6995",
      category: "Emission Nebula",
      src: "./astro/NGC6992 - Eastern Veil Nebula.jpg",
      details: `Date: 08/18/2025
Gain: 101
Offset: 50
Subs: 10x240 (M3)
Scope: 150mm Newtonian
Filter: L-Ultimate
Distance: 2,400 ly
Constellation: Cygnus`,
      date: "2025-08-18",
      rank: 20
    },

    {
      id: "western-veil",
      description: "A sweeping ribbon of gas marks the western side of the Veil supernova remnant.",
      title: "Western Veil Nebula: NGC6960",
      category: "Emission Nebula",
      src: "./astro/NGC6960 - Western Veil Nebula.jpg",
      details: `Date: 08/19/2025
Gain: 101
Offset: 50
Subs: 10x240 (M2)
Scope: 150mm Newtonian
Filter: L-Ultimate
Distance: 2,400 ly
Constellation: Cygnus`,
      date: "2025-08-19",
      rank: 21
    },

    {
      id: "wizard",
      description: "Sculpted clouds of gas surround a young star cluster in Cepheus.",
      title: "Wizard Nebula: NGC7380",
      category: "Emission Nebula",
      src: "./astro/NGC7380 - Wizard Nebula.jpg",
      details: `Date: 08/19/2025
Gain: 101
Offset: 50
Subs: 47x240
Scope: 150mm Newtonian
Filter: L-Ultimate
Distance: 7,000 ly
Constellation: Cepheus`,
      date: "2025-08-19",
      rank: 22
    },

    {
      id: "heart",
      description: "The Heart Nebula's broad outline shares the frame with the brighter Fish Head region near its edge.",
      objects: "Heart Nebula (IC1805), Fish Head Nebula (IC1795)",
      title: "Heart and Fish Head Nebulae: IC1805 and IC1795",
      category: "Emission Nebula",
      src: "./astro/IC1805 - Heart Nebula.jpg",
      details: `Date: 11/11/2025
Gain: 101
Offset: 50
Subs: 217x60
Scope: ASKAR FRA300 Pro
Filter: L-Ultimate
Distance: 7,500 ly
Constellation: Cassiopeia`,
      date: "2025-11-11",
      rank: 23
    },

    {
      id: "horsehead-flame",
      description: "The dark Horsehead is silhouetted against IC434, alongside the Flame Nebula and the blue reflection nebula NGC2023.",
      objects: "Horsehead (B33), Flame (NGC2024), IC434, NGC2023",
      title: "Horsehead and Flame Nebulae: B33 and NGC2024",
      category: "Emission Nebula",
      src: "./astro/B33 - Horsehead Nebula.jpg",
      details: `Date: 02/12/2026
Gain: 101
Offset: 50
Subs: 53x60
Scope: ASKAR FRA300 Pro
Filter: None
Distance: 1,500 ly
Constellation: Orion`,
      date: "2026-02-12",
      rank: 24
    },

    {
      id: "orion-running-man",
      description: "The bright Orion Nebula and its smaller neighbor M43 share the view with the blue clouds of the Running Man Nebula.",
      objects: "Orion Nebula (M42), M43, Running Man (NGC1977 region)",
      title: "Orion and Running Man Nebulae: M42, M43 and NGC1977",
      category: "Emission Nebula",
      src: "./astro/M42 - Orion Nebula.jpg",
      details: `Date: 11/08/2025
Gain: 101
Offset: 50
Subs: 166x60
Scope: ASKAR FRA300 Pro
Filter: None
Distance: 1,300 ly
Constellation: Orion`,
      date: "2025-11-08",
      rank: 26
    },

    {
      id: "pleiades",
      description: "Blue reflection nebulosity surrounds the bright stars of the Pleiades cluster.",
      title: "Pleiades: M45",
      category: "Reflection Nebula",
      src: "./astro/M45 - Pleiades.jpg",
      details: `Date: 11/08/2025
Gain: 101
Offset: 50
Subs: 88x60
Scope: ASKAR FRA300 Pro
Filter: None
Distance: 444 ly
Constellation: Taurus`,
      date: "2025-11-08",
      rank: 27
    },

    {
      id: "ring",
      description: "A small, bright ring marks a shell of gas shed by an aging star.",
      title: "Ring Nebula: M57",
      category: "Planetary Nebula",
      src: "./astro/M57 - Ring Nebula.jpg",
      details: `Date: 06/26/2026 - 06/29/2026
Gain: 101
Offset: 50
Subs: 231x180
Scope: Celestron C8
Filter: None
Distance: 2,000 ly
Constellation: Lyra`,
      date: "2026-06-26",
      rank: 33
    },

    {
      id: "dumbbell",
      description: "The luminous lobes of the Dumbbell Nebula reveal gas released late in a star's life.",
      title: "Dumbbell Nebula: M27",
      category: "Planetary Nebula",
      src: "./astro/M27 - Dumbbell Nebula.jpg",
      details: `Date: 06/30/2026 - 07/02/2026
Gain: 101
Offset: 50
Subs: 209x180
Scope: Celestron C8
Filter: L-Ultimate
Distance: 1,240 ly
Constellation: Vulpecula`,
      date: "2026-06-30",
      rank: 34
    },

    {
      id: "milky-way",
      description: "A wide view of the Milky Way photographed from Sequoia, with dark dust clouds threading through the star fields.",
      title: "Milky Way",
      category: "Wide-field",
      src: "./astro/WF - Milky Way (08:25:25 - Sequoia).jpg",
      details: `Date: 08/25/2025
ISO: 500
Subs: 74x30
F-ratio: F/2.4
Lens: 14mm Rokinon`,
      date: "2025-08-25",
      rank: 28
    },

    {
      id: "andromeda-wide",
      description: "Andromeda appears beside the broad band of the Milky Way in this wide view from Sequoia.",
      objects: "Andromeda Galaxy (M31), Milky Way",
      title: "Andromeda and the Milky Way",
      category: "Wide-field",
      src: "./astro/WF - M31 - Andromeda Galaxy (08:25:25 - Sequoia).jpg",
      details: `Date: 08/25/2025
ISO: 500
Subs: 22x30
F-ratio: F/2.4
Lens: 14mm Rokinon`,
      date: "2025-08-25",
      rank: 29
    }
  ];

  function thumbnailPath(src) {
    return src.replace("./astro/", "./astro_thumbnails/");
  }

  return { imageData, thumbnailPath };
})();
