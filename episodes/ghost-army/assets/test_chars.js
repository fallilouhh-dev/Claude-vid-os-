export default ({ scene, ink, makeToon, rifle, V }) => {
  const C = [
    makeToon({ kit: "us", hat: "m1", seed: 1 }),
    makeToon({ kit: "us", hat: "m1", stache: true, stripes: true, wide: 1.12, seed: 2 }),
    makeToon({ kit: "us", hat: "m1", seed: 3, body: "#6a6644" }),
    makeToon({ kit: "ger", hat: "stahl", seed: 4 }),
    makeToon({ kit: "ger", hat: "stahl", stache: true, wide: 1.1, seed: 5 }),
  ];
  C.forEach((c, i) => { c.root.position.set(-2.4 + i * 1.2, 0, 0); scene.add(c.root); ink.tagParts(c.root); });
  C[1].setFace({ eyes: "angry", brows: "angry", mouth: "shout" }); C[0].setFace({ eyes: "smug", mouth: "smirk" });
  window.C = C;
};
