# TODO

## Planned Features

- Color info view
  - with Copic, Prismacolor, etc codes 
- palette preview (using designs)

## Dev QOL stuff

- commit hooks for lint, typecheck, formatting
- CD/CI? (later on)

## Settings

i want to do a settings screen but don't necessarily know what to add. here's the list so far:

- Color scheme (dark, light, auto)
- Generated palette settings (figure out which)

## REDESIGN - to fix

I'm adding these as I see them for the next agent implementing the next redesign Step to fix. please remove anyones that are already planned in future steps

- buttons on top of blurred surfaces or fully opaque should never be blurred themselves, example: color format dropdown on color picker, option list option row
- Add swatch button clashes with Color Picker ![example](image.png)
- for Option Lists in dropdowns: make the Svelte component have a "Show Selected" toggle. when true, it makes the option list add a check mark in front of the currently selected option. if false, the currently selected option is NOT shown at all in the options list
  - after this, change the color format dropdown in color picker to have the show selected toggle OFF.

### Controls pill on swatches

- Lock animation (where the controls pill shrinks to only the locked icon size) plays while still hovering. it should instead only play after user has stopped hovering <video controls src="Kooha-2026-12-22-19-38-06.mp4" title="Title"></video>
- Lock animation is too slow and has no easing
- buttons' shadows are getting clipped, except for the Lock button shadow:
  ![remove button hovered](image-1.png)
  ![shades button hovered](image-2.png)
  ![lock button hovered (no clipping)](image-3.png)
  ![edit button hovered](image-4.png)
