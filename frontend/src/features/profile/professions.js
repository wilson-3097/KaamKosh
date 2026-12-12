// The professions offered in the profile's dropdown. The chosen name is saved as the profession text;
// a value saved earlier that is not listed is kept as an extra option. More can be added here later.
export const PROFESSIONS = [
  "Electrician",
  "Vehicle mechanic",
  "Plumber",
  "AC and refrigerator technician",
  "Carpenter",
  "Painter",
  "Mobile and appliance repair",
  "Welder",
  "Other",
];

/** The string key that shows a listed profession in the screen language; null for one typed or saved earlier. */
export const professionKey = (name) => {
  const i = PROFESSIONS.indexOf(name);
  return i < 0 ? null : `profile.prof.${i}`;
};
