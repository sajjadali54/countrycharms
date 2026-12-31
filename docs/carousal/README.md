# Country Charm LinkedIn Carousel

A 7-slide, portrait 4:5 LinkedIn document carousel for the Country Charm project.

## Files

- `country_charm_carousel.tex` - LaTeX source.
- `assets/home.png` - homepage screenshot.
- `assets/map.png` - map screenshot.
- `assets/story.png` - story detail screenshot.
- `assets/share.png` - share-experience form screenshot.
- `country_charm_carousel.pdf` - compiled carousel.

## Compile

Keep the `assets/` folder beside the `.tex` file, then run the following command twice:

```bash
pdflatex country_charm_carousel.tex
```

The source uses Beamer, TikZ, tcolorbox, Lato and TeX Gyre Termes. Install the missing LaTeX packages through MiKTeX Console or your TeX distribution if prompted.

## Updating screenshots

Replace the PNGs in `assets/` while keeping the same filenames, then compile again. The PDF page size is 8 x 10 inches (4:5 portrait).

## Content notes

Project-specific functionality, architecture, test counts, Wilson score examples and the pre-public-launch limitations are based on the Country Charm repository and project documentation. The app is described as locally runnable with Docker Compose; this carousel does not claim that it is a publicly deployed production service.
