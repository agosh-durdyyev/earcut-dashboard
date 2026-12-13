// Pitch demo: deals whose campaign plays an ad made ahead of time with Higgsfield shots on the song's 15 s hook,
// so the live demo doesn't wait minutes for generation. Keyed by plan id.
export type DemoAdInfo = { src: string; product: string; brand: string; title: string; blurb: string };
export const DEMO_ADS: Record<string, DemoAdInfo> = {
  "828bab50-0fa9-4ef6-8756-12eb819b4092": { src: "/demo/fizz-sparkling-lime.mp4", product: "https://api.earcut.com/media/deal/97de279c-8e51-4fa9-8b54-2de9679aa3d3.jpg", brand: "Fizz & Co",
    title: "Sparkling Lime, 330 ml can", blurb: 'A 15 s vertical ad on the hook of "Versus" by The Motans: realistic shots with a fictional lead, the product, cut on the beat.' },
  "4d8b67aa-871a-428b-96a5-ae3f5cdcc231": { src: "/demo/ride-escooters.mp4", product: "https://api.earcut.com/media/deal/5b4f92f8-310b-45ff-908f-4d5fd86f20d9.jpg", brand: "Ride",
    title: "Ride e-scooters, first ride free", blurb: 'A 15 s vertical ad on the hook of "Versus" by The Motans: home after the gig through the city at night, helmet on, code SONG on screen.' },
  "7ab13f0e-1dc5-47bb-8c6a-e34fc4163197": { src: "/demo/nordwind-pulse.mp4", product: "https://api.earcut.com/media/deal/6afba8fd-d5e2-476e-9041-dafb64589d6f.jpg", brand: "Nordwind",
    title: "Pulse running sneakers", blurb: 'A 15 s vertical ad on the hook of "Versus" by The Motans: sneakers moving through the city at night, code NIGHT15.' },
};
