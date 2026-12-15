"""Shape settings pushing the CC0 base toward the owner's reference images.
Each entry: target file -> weight. Edit and rebuild to adjust the likeness."""

MACRO = {
    # adult male, mid-twenties
    'macrodetails/universal-male-young-averagemuscle-averageweight.target': 0.8,
    'macrodetails/universal-male-young-averagemuscle-maxweight.target': 0.2,   # slightly fuller build/face
    # South Asian blend
    'macrodetails/caucasian-male-young.target': 0.55,
    'macrodetails/asian-male-young.target': 0.3,
    'macrodetails/african-male-young.target': 0.15,
    'macrodetails/height/male-young-averagemuscle-averageweight-maxheight.target': 0.05,
    'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions.target': 0.6,
}

FACE = {
    # rounder, fuller face with soft jaw
    'head/head-oval.target': 0.35,
    'head/head-scale-horiz-decr.target': 0.12,
    'head/head-fat-incr.target': 0.1,
    'l-cheek-volume-incr': 0.12,
    'l-cheek-bones-incr': 0.15,
    'chin/chin-prominent-decr.target': 0.1,
    'neck/neck-scale-horiz-incr.target': 0.2,
    # nose: medium, slightly broad base
    'nose/nose-flaring-incr.target': 0.1,
    'nose/nose-scale-horiz-decr.target': 0.15,
    'nose/nose-scale-vert-incr.target': 0.15,
    'nose/nose-point-width-incr.target': 0.25,
    # lips: medium-full
    'mouth/mouth-lowerlip-volume-incr.target': 0.25,
    'mouth/mouth-upperlip-volume-incr.target': 0.1,
    'mouth/mouth-scale-horiz-decr.target': 0.1,
    'mouth/mouth-angles-up.target': 0.35,
    # eyes: medium, gently hooded
    'l-eye-scale-incr': 0.15,
    'l-eye-height2-incr': 0.35,
    'l-eye-height1-incr': 0.2,
    # brows
    'eyebrows/eyebrows-trans-down.target': 0.15,
}
