"""Curated object guides with public references and NASA imagery."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

from fastapi import HTTPException

from app.services import nasa


def object_guide(slug, name, category, distance, constellation, size, discovery, explanation,
                 characteristics, fact, source, theories, related, aliases=(), esa=None):
    return {"slug": slug, "name": name, "category": category, "distance": distance,
        "constellation": constellation, "size": size, "discovery": discovery, "explanation": explanation,
        "characteristics": characteristics, "fact": fact, "source": source, "theories": theories,
        "related": related, "aliases": list(aliases), "esa": esa}


OBJECTS = [
    object_guide("andromeda-galaxy", "Andromeda Galaxy", "Galaxies", "About 2.5 million light-years",
        "Andromeda", "The bright stellar disk spans roughly 220,000 light-years",
        "Visible to the unaided eye under dark skies. Al-Sufi described it in 964; its extragalactic nature was established in the 1920s.",
        "Andromeda is a spiral galaxy in the Local Group. Its stars and gas orbit a common gravitational centre.",
        "A central bulge, spiral arms and dust lanes are visible in images at different wavelengths.",
        "Its light began travelling toward Earth long before modern humans appeared.",
        "https://science.nasa.gov/universe/galaxies/", ["general-relativity", "dark-matter"],
        ["whirlpool-galaxy", "milky-way"], ["M31", "NGC 224"], "https://esahubble.org/images/heic1502a/"),
    object_guide("milky-way", "Milky Way", "Galaxies", "Earth lies inside it",
        "Spans the sky", "Stellar disk about 100,000 light-years across",
        "Visible since antiquity. Galileo resolved its band into stars with a telescope in 1610.",
        "Our Solar System orbits the centre of this barred spiral galaxy.",
        "Its disk contains stars, gas and dust, surrounded by a much larger halo.",
        "The Galactic centre lies in the direction of Sagittarius.",
        "https://science.nasa.gov/universe/galaxies/", ["dark-matter"], ["andromeda-galaxy"], ["Galaxy"]),
    object_guide("whirlpool-galaxy", "Whirlpool Galaxy", "Galaxies", "About 31 million light-years",
        "Canes Venatici", "About 76,000 light-years across",
        "Charles Messier catalogued M51 in 1773. Its spiral structure was later observed by Lord Rosse.",
        "A spiral galaxy interacting with its smaller companion NGC 5195.",
        "Its arms contain young stars, gas and prominent dust lanes.",
        "The interaction helps shape the visible spiral pattern.",
        "https://science.nasa.gov/universe/galaxies/", ["dark-matter"],
        ["andromeda-galaxy"], ["M51", "NGC 5194"]),
    object_guide("orion-nebula", "Orion Nebula", "Nebulae", "About 1,350 light-years",
        "Orion", "The bright region spans roughly 24 light-years",
        "Known to early telescopic observers; Nicolas-Claude Fabri de Peiresc recorded it in 1610.",
        "A nearby star-forming region where ultraviolet radiation from young stars ionizes gas.",
        "The bright central region contains the Trapezium stars and many young stellar objects.",
        "It is visible as a fuzzy patch in Orion's sword under suitable conditions.",
        "https://science.nasa.gov/universe/nebulae/", ["stellar-evolution"], ["crab-nebula"], ["M42"]),
    object_guide("crab-nebula", "Crab Nebula", "Nebulae", "About 6,500 light-years",
        "Taurus", "About 11 light-years across",
        "The remnant is associated with the guest star recorded in 1054. John Bevis observed the nebula in 1731.",
        "An expanding supernova remnant powered in part by a rapidly rotating neutron star.",
        "Filaments of gas surround a bright central region and the Crab pulsar.",
        "The pulsar emits radiation in a regular cycle.",
        "https://science.nasa.gov/universe/nebulae/", ["stellar-evolution"], ["orion-nebula"], ["M1"]),
    object_guide("jupiter", "Jupiter", "Planets", "Varies with orbital position",
        "Varies along the ecliptic", "Equatorial diameter about 143,000 km",
        "Visible since antiquity, with no single known discoverer.",
        "The largest planet in the Solar System is a gas giant dominated by hydrogen and helium.",
        "Cloud bands, powerful storms and a strong magnetic field shape its appearance.",
        "Galileo observed four large moons orbiting Jupiter in 1610.",
        "https://science.nasa.gov/jupiter/", ["nebular-hypothesis"], ["saturn", "earth"]),
    object_guide("saturn", "Saturn", "Planets", "Varies with orbital position",
        "Varies along the ecliptic", "Equatorial diameter about 120,500 km",
        "Visible since antiquity. Huygens identified its ring system in the seventeenth century.",
        "Saturn is a gas giant encircled by rings of icy particles.",
        "Its atmosphere contains bands and storms, and its moons include Titan and Enceladus.",
        "The main rings are broad but remarkably thin.",
        "https://science.nasa.gov/saturn/", ["nebular-hypothesis"], ["jupiter", "earth"]),
    object_guide("earth", "Earth", "Planets", "Reference planet",
        "Not applicable", "Mean diameter about 12,742 km",
        "Earth has been known throughout human history.",
        "Earth is a rocky planet with oceans, an atmosphere and active geological cycles.",
        "Liquid surface water and a protective atmosphere support diverse environments.",
        "Earth's rotation and orbit determine the length of the day and year.",
        "https://science.nasa.gov/earth/", ["nebular-hypothesis"], ["moon", "jupiter"]),
    object_guide("moon", "Moon", "Solar System", "About 384,400 km on average",
        "Varies along the ecliptic", "Diameter about 3,475 km",
        "The Moon has been observed since antiquity.",
        "Earth's natural satellite reflects sunlight and experiences phases as it orbits Earth.",
        "Its rocky surface contains cratered highlands and dark volcanic plains.",
        "The Moon rotates once per orbit, keeping nearly the same face toward Earth.",
        "https://science.nasa.gov/moon/", ["nebular-hypothesis"], ["earth"]),
    object_guide("sun", "Sun", "Stars", "About 150 million km",
        "Varies along the ecliptic", "Diameter about 1.39 million km",
        "Known since antiquity; no single discoverer is recorded.",
        "Our nearest star produces energy through nuclear fusion in its core.",
        "The Sun has a hot corona, a visible photosphere and a magnetically active atmosphere.",
        "Sunspots are cooler regions associated with strong magnetic fields.",
        "https://science.nasa.gov/sun/", ["stellar-evolution"], ["earth", "jupiter"]),
    object_guide("trappist-1", "TRAPPIST-1", "Stars", "About 40 light-years",
        "Aquarius", "A very small ultracool dwarf star",
        "The planetary system was announced by an international team in 2016 and expanded in 2017.",
        "An ultracool dwarf hosts seven known roughly Earth-sized transiting planets.",
        "Transit observations measure the planets as they pass in front of the star.",
        "Several planets orbit within the region where surface liquid water could be possible under suitable conditions.",
        "https://science.nasa.gov/exoplanets/", ["nebular-hypothesis"], ["sun"], ["TRAPPIST-1 system"]),
    object_guide("sagittarius-a-star", "Sagittarius A*", "Black Holes", "About 26,000 light-years",
        "Sagittarius", "Its event horizon is on the scale of tens of millions of kilometres",
        "Radio observations identified the compact source in 1974. Stellar orbits later established its large central mass.",
        "The compact object at the Galactic centre is a supermassive black hole.",
        "Its gravity shapes nearby stellar orbits. The Event Horizon Telescope released an image of its surroundings in 2022.",
        "Its mass is about four million times that of the Sun.",
        "https://science.nasa.gov/universe/black-holes/", ["general-relativity", "black-hole-thermodynamics"],
        ["milky-way"], ["Sgr A*"]),
]


def search_objects(q="", category=""):
    terms = q.casefold().split()
    return [o for o in OBJECTS if (not category or o["category"] == category) and
        all(t in " ".join([o["name"], o["slug"], *o["aliases"]]).casefold() for t in terms)]


@lru_cache(maxsize=64)
def object_image(name):
    try:
        results = nasa.search(name.replace("*", ""))
        return next((i for i in results if name.casefold() in i["title"].casefold()), None)
    except HTTPException:
        return None


def get_object(slug):
    item = next((o for o in OBJECTS if o["slug"] == slug), None)
    if not item:
        raise HTTPException(404, "Celestial object not found")
    with ThreadPoolExecutor(max_workers=2) as pool:
        image = pool.submit(object_image, item["name"])
        return {**item, "image": image.result()}
