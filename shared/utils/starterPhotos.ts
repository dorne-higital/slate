import type { TemplateKey } from './siteTemplates'

/**
 * The starting photos for each template (siteTemplates.ts): free photos from Pexels (pexels.com/license: free for
 * commercial use, no credit needed; we don't sell them on). They're stored once in media storage under
 * starter/{template}/{name}.jpg by scripts/starter-photos.ts, and copied into each new site's media library.
 * Slots: hero (the home page photo), about, work-1 to work-4 (gallery and portfolio). No identifiable faces, so a
 * new site never looks like it has staff or customers it doesn't.
 */
export interface StarterPhoto {
    template: TemplateKey
    name: 'hero' | 'about' | 'work-1' | 'work-2' | 'work-3' | 'work-4'
    alt: string
    pexelsId: string
    photographer: string
    width: number
    height: number
}

export const starterPhotoKey = (p: Pick<StarterPhoto, 'template' | 'name'>) => `starter/${p.template}/${p.name}.jpg`
/** The file name in the site's media library; Site health spots starting photos still in use by it */
export const starterPhotoFilename = (p: Pick<StarterPhoto, 'template' | 'name'>) => `starter-${p.template}-${p.name}.jpg`
export const isStarterPhoto = (filename: string) => filename.startsWith('starter-')
export const pexelsPage = (p: Pick<StarterPhoto, 'pexelsId'>) => `https://www.pexels.com/photo/${p.pexelsId}/`

// Kept last: Nuxt's auto-import scanner drops exports that follow an exported array literal
export const STARTER_PHOTOS: StarterPhoto[] = [
    { template: 'trade', name: 'hero', pexelsId: '6908565', photographer: 'Max Vakhtbovych', width: 1600, height: 1067, alt: 'A modern kitchen with wooden cabinets, open shelves and built-in appliances' },
    { template: 'trade', name: 'about', pexelsId: '5973908', photographer: 'Ono Kosuki', width: 1600, height: 977, alt: 'Hand tools, a ruler and offcuts of wood laid out on a workbench' },
    { template: 'trade', name: 'work-1', pexelsId: '7195739', photographer: 'Max Vakhtbovych', width: 1600, height: 1068, alt: 'A finished kitchen with light wooden cabinets and a dining table' },
    { template: 'trade', name: 'work-2', pexelsId: '8134805', photographer: 'Max Vakhtbovych', width: 1600, height: 1068, alt: 'A newly fitted bathroom with grey stone-effect tiles and a bath' },
    { template: 'trade', name: 'work-3', pexelsId: '4162016', photographer: 'Magda Ehlers', width: 1600, height: 983, alt: 'A red lawnmower on freshly cut grass' },
    { template: 'trade', name: 'work-4', pexelsId: '5799051', photographer: 'Ivan S', width: 1600, height: 1067, alt: 'A paint roller resting against a freshly painted orange wall' },
    { template: 'food', name: 'hero', pexelsId: '17206102', photographer: 'Matheus Bertelli', width: 1600, height: 1067, alt: 'Tables laid for a meal, with glasses, napkins and a vase of flowers in a bright dining room' },
    { template: 'food', name: 'about', pexelsId: '29833130', photographer: 'Aaryan Jain', width: 1600, height: 1067, alt: 'A café counter with an espresso machine and bags of coffee beans on the shelves' },
    { template: 'food', name: 'work-1', pexelsId: '6205779', photographer: 'Tim Douglas', width: 1600, height: 1172, alt: 'Milk being poured into a coffee to make latte art' },
    { template: 'food', name: 'work-2', pexelsId: '3768001', photographer: 'Willo M.', width: 1600, height: 1200, alt: 'Eggs Benedict with smoked salmon and hollandaise on a plate' },
    { template: 'food', name: 'work-3', pexelsId: '26847293', photographer: 'Sarah Arasco', width: 1600, height: 1259, alt: 'A colourful salad with egg, fruit and greens on a patterned plate' },
    { template: 'food', name: 'work-4', pexelsId: '8633662', photographer: 'Lauren Heaton', width: 1600, height: 1067, alt: 'Freshly baked loaves and rolls with golden crusts' },
    { template: 'shop', name: 'hero', pexelsId: '28210538', photographer: 'Jasinto Shabani', width: 1600, height: 1067, alt: 'A flower shop front with buckets of colourful flowers outside' },
    { template: 'shop', name: 'about', pexelsId: '6309756', photographer: 'furkanfdemir', width: 1600, height: 1069, alt: 'Shelves of gifts and homewares inside a small independent shop' },
    { template: 'shop', name: 'work-1', pexelsId: '947914', photographer: 'Andrea Piacquadio', width: 1600, height: 1067, alt: 'Bunches of bright flowers in vases on a shop counter' },
    { template: 'shop', name: 'work-2', pexelsId: '28867382', photographer: 'Lâm Thanh', width: 1600, height: 1067, alt: 'Handmade ceramic jars and pots with a painted flower design' },
    { template: 'shop', name: 'work-3', pexelsId: '1827130', photographer: 'Zhanzat Mamytova', width: 1600, height: 1067, alt: 'Inside a boutique, with clothes on rails and a mirror' },
    { template: 'shop', name: 'work-4', pexelsId: '40895371', photographer: 'Vitaly Gariev', width: 1600, height: 900, alt: 'Hands shaping a small clay pot on a potter’s wheel' },
    { template: 'beauty', name: 'hero', pexelsId: '7195805', photographer: 'Max Vakhtbovych', width: 1600, height: 1068, alt: 'A modern hair salon with styling chairs, mirrors and basins' },
    { template: 'beauty', name: 'about', pexelsId: '7750124', photographer: 'Max Vakhtbovych', width: 1600, height: 1044, alt: 'A bright salon with round lit mirrors and chairs' },
    { template: 'beauty', name: 'work-1', pexelsId: '3992850', photographer: 'cottonbro studio', width: 1067, height: 1600, alt: 'A leather barber’s chair in a salon' },
    { template: 'beauty', name: 'work-2', pexelsId: '5238075', photographer: 'kaboompics', width: 1600, height: 1067, alt: 'Hands painting nails with clear polish' },
    { template: 'beauty', name: 'work-3', pexelsId: '7691112', photographer: 'ROMAN ODINTSOV', width: 1600, height: 1067, alt: 'Skincare bottles and creams beside folded white towels' },
    { template: 'beauty', name: 'work-4', pexelsId: '6188050', photographer: 'Tima Miroshnichenko', width: 1600, height: 1067, alt: 'A stack of soft folded towels in a spa' },
    { template: 'health', name: 'hero', pexelsId: '36833354', photographer: 'Paulina Vargas', width: 1600, height: 1067, alt: 'A calm Pilates studio with reformer machines by the windows' },
    { template: 'health', name: 'about', pexelsId: '7789616', photographer: 'Ivan Babydov', width: 1600, height: 1066, alt: 'A bright, tidy treatment room with a couch and a desk' },
    { template: 'health', name: 'work-1', pexelsId: '6628601', photographer: 'KoolShooters', width: 1600, height: 1067, alt: 'A therapist’s hands massaging someone’s back' },
    { template: 'health', name: 'work-2', pexelsId: '13538710', photographer: 'Juan Manuel Montejano Lopez', width: 1600, height: 1067, alt: 'A physiotherapist’s hands supporting an ankle during treatment' },
    { template: 'health', name: 'work-3', pexelsId: '5619462', photographer: 'Nico Becker', width: 1600, height: 1227, alt: 'A clinic room with a green treatment chair and tidy equipment' },
    { template: 'health', name: 'work-4', pexelsId: '7789609', photographer: 'Ivan Babydov', width: 1600, height: 1067, alt: 'A teal treatment couch in a clinic room' },
    { template: 'professional', name: 'hero', pexelsId: '265101', photographer: 'Pixabay', width: 1600, height: 1065, alt: 'A bright desk by a window with a laptop, notebook and a plant' },
    { template: 'professional', name: 'about', pexelsId: '20390772', photographer: 'Paul Seling', width: 1600, height: 900, alt: 'A meeting room with a table, chairs, plants and a screen' },
    { template: 'professional', name: 'work-1', pexelsId: '8145328', photographer: 'olia danilevich', width: 1600, height: 1067, alt: 'Hands on laptops beside printed charts on a desk' },
    { template: 'professional', name: 'work-2', pexelsId: '414565', photographer: 'Pixabay', width: 1600, height: 1067, alt: 'A notebook and pen beside a cup of coffee on a wooden table' },
    { template: 'professional', name: 'work-3', pexelsId: '33175673', photographer: 'Bia Limova', width: 1600, height: 1067, alt: 'A calculator, glasses and printed charts on a desk' },
    { template: 'professional', name: 'work-4', pexelsId: '31107362', photographer: 'Newman Photographs', width: 1600, height: 1067, alt: 'A meeting table set with glasses and bottles of water' },
    { template: 'studio', name: 'hero', pexelsId: '6044300', photographer: 'Skylar Kang', width: 1600, height: 1060, alt: 'A bright studio desk with design sketches, photos and plants' },
    { template: 'studio', name: 'about', pexelsId: '4499737', photographer: 'Chelsey Horne', width: 1600, height: 1066, alt: 'A photography studio desk with a light and a camera' },
    { template: 'studio', name: 'work-1', pexelsId: '7129658', photographer: 'Michael Burrows', width: 1600, height: 1067, alt: 'A camera beside a spread of printed photographs' },
    { template: 'studio', name: 'work-2', pexelsId: '2324808', photographer: 'MESSALA CIULLA', width: 1600, height: 1060, alt: 'A hand sketching a design with a pen in a sketchbook' },
    { template: 'studio', name: 'work-3', pexelsId: '134469', photographer: 'Alexander Dummer', width: 1600, height: 900, alt: 'A white photo studio with lights and softboxes' },
    { template: 'studio', name: 'work-4', pexelsId: '6358804', photographer: 'Anna Tarazevich', width: 1600, height: 1067, alt: 'Rows of colourful thread spools' },
    { template: 'club', name: 'hero', pexelsId: '38304457', photographer: 'Ben Prater', width: 1600, height: 1067, alt: 'Colourful bunting along an old stone wall in a village' },
    { template: 'club', name: 'about', pexelsId: '37487180', photographer: 'Gene Samit', width: 1600, height: 1200, alt: 'Raised vegetable beds in a community garden' },
    { template: 'club', name: 'work-1', pexelsId: '12585890', photographer: 'BOOM 💥 Photography', width: 1600, height: 1067, alt: 'A football on the white line of a grass pitch' },
    { template: 'club', name: 'work-2', pexelsId: '7475178', photographer: 'Mikhail Nilov', width: 1600, height: 1067, alt: 'A volunteer in a blue T-shirt holding seedlings in cupped hands' },
    { template: 'club', name: 'work-3', pexelsId: '16688911', photographer: 'Саша Алалыкин', width: 1600, height: 1067, alt: 'Badminton rackets and a shuttlecock' },
    { template: 'club', name: 'work-4', pexelsId: '37482853', photographer: 'Peter Dyllong', width: 1600, height: 1067, alt: 'Bunting strung across a street between old houses' },
    { template: 'pet', name: 'hero', pexelsId: '29137627', photographer: 'Ar kay', width: 1600, height: 1152, alt: 'A dog walker in a yellow coat with four small dogs on an autumn path' },
    { template: 'pet', name: 'about', pexelsId: '4458432', photographer: 'Enrique', width: 1067, height: 1600, alt: 'A golden dog asleep on a cushion on the sofa' },
    { template: 'pet', name: 'work-1', pexelsId: '35285296', photographer: 'Magda Ehlers', width: 1600, height: 1067, alt: 'A black and white collie resting in a leafy garden' },
    { template: 'pet', name: 'work-2', pexelsId: '19145874', photographer: 'Goochie Poochie Grooming', width: 1600, height: 1068, alt: 'A curly grey poodle sitting calmly on a grooming table' },
    { template: 'pet', name: 'work-3', pexelsId: '62379', photographer: 'Snapwire', width: 1600, height: 1064, alt: 'Someone walking four dogs along a woodland path' },
    { template: 'pet', name: 'work-4', pexelsId: '6131161', photographer: 'Tima Miroshnichenko', width: 1067, height: 1600, alt: 'A small terrier being washed in the bath' }
]
