/**
 * Photographs on the public site, served straight from Pexels and Unsplash
 * (both free to use under their licences, no attribution required; the
 * footer credits them anyway). `src(w)` gives a resized copy from their CDNs.
 */
export interface Photo {
  src: (w: number) => string;
  alt: string;
  credit: string;
  /** Where to keep the subject when the photo is cropped. */
  focus?: string;
}

const pexels = (id: number) => (w: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
const unsplash = (id: string) => (w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=75&w=${w}`;

/** srcSet for a photo at the given widths. */
export const srcSet = (p: Photo, widths = [640, 1080, 1600, 2200]) => widths.map((w) => `${p.src(w)} ${w}w`).join(", ");

export const PHOTOS = {
  palace: { src: unsplash("1756190564669-215843660e93"), alt: "A bride and groom holding hands under a flower-lined palace arch at dusk", credit: "roshan pms · Unsplash", focus: "50% 60%" },
  couple: { src: unsplash("1722953544597-57a8ba8eed44"), alt: "A couple in red lehenga and ivory sherwani on their wedding stage", credit: "ARTO SURAJ · Unsplash", focus: "50% 30%" },
  mehndi: { src: pexels(40121877), alt: "A bride's hands with mehndi, rings and bangles", credit: "Photo Angle · Pexels" },
  shooting: { src: pexels(33072063), alt: "A photographer framing a wedding couple on the camera screen", credit: "Pexels", focus: "60% 50%" },
  editing: { src: pexels(16313647), alt: "A photographer at a desk with a camera, a laptop and printed photo books", credit: "Pexels" },
  liveView: { src: pexels(11277389), alt: "A camera's flip screen showing a couple during a shoot", credit: "Pexels", focus: "40% 55%" },
  bridalHands: { src: pexels(2286400), alt: "A bride's hands with mehndi, gold bangles and red nails", credit: "Muneeb Zaidi · Pexels" },
  maternity: { src: pexels(18671450), alt: "A couple posing for a maternity shoot, she in a yellow gown", credit: "Pexels", focus: "50% 25%" },
  newborn: { src: pexels(8765025), alt: "A newborn asleep in a basket wearing a knitted bunny hood", credit: "Pexels" },
  portrait: { src: pexels(26027292), alt: "A studio portrait of a woman in a black dress against white panelling", credit: "Pexels", focus: "50% 25%" },
  product: { src: pexels(8752410), alt: "A product table between two softboxes with a camera on a tripod", credit: "Pexels" },
  studio: { src: pexels(30332804), alt: "An empty photo studio lit by two tall softboxes", credit: "Pexels" },
  lens: { src: pexels(3616964), alt: "A 50mm lens facing the camera on a black background", credit: "Daniel Reche · Pexels" },
} satisfies Record<string, Photo>;
