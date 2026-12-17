/** “They have no tanks.” becomes they-have-no-tanks, so a section can be linked to. */
export const anchor = (text: string) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
