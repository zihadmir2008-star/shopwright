/**
 * Original product artwork for CAIRN & CO.
 *
 * The account cannot run the paid image generator, so the catalogue imagery is
 * produced here as original vector illustrations: a layered, side-profile
 * silhouette per shoe archetype, rendered in the brand palette for each
 * colourway. Everything is drawn from scratch — no third-party asset is used.
 *
 *   node tools/generate-product-art.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2] ?? path.join(process.cwd(), 'public', 'products');

/* ------------------------------------------------------------------ */
/* Palette helpers                                                     */
/* ------------------------------------------------------------------ */

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Blend towards white by amount 0..1 */
function lighten(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({
    r: r + (255 - r) * amount,
    g: g + (255 - g) * amount,
    b: b + (255 - b) * amount,
  });
}

/** Blend towards black by amount 0..1 */
function darken(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({ r: r * (1 - amount), g: g * (1 - amount), b: b * (1 - amount) });
}

/* ------------------------------------------------------------------ */
/* Archetype geometry                                                  */
/* ------------------------------------------------------------------ */

/**
 * Each archetype returns the layered shapes of one shoe, drawn facing left
 * inside a 1200 x 1200 canvas. The shoe sits on a ground line at y = 790.
 */
const ARCHETYPES = {
  /** Low court sneaker with a flat cup sole. */
  court: (p) => ({
    sole: `M 176 640 C 176 604 214 584 278 580 L 830 586 C 900 588 940 610 942 652
            C 944 700 902 726 838 728 L 288 728 C 216 728 176 692 176 640 Z`,
    midsole: `M 176 640 C 176 604 214 584 278 580 L 830 586 C 900 588 940 610 942 652
              L 942 676 C 938 712 898 726 838 728 L 288 728 C 216 728 176 692 176 640 Z`,
    outsole: `M 200 700 C 230 720 268 728 312 728 L 838 728 C 892 727 930 712 940 692
              C 936 716 900 728 838 730 L 300 730 C 252 730 218 720 200 700 Z`,
    upper: `M 182 636 C 196 578 240 520 312 476 C 386 430 478 402 566 386
            C 612 378 654 366 690 348 L 790 344 C 848 348 890 380 920 424
            C 948 466 958 520 954 566 C 951 602 944 624 938 640
            C 860 664 700 676 540 676 C 380 676 240 662 182 636 Z`,
    toe: `M 312 476 C 250 512 210 566 196 626 C 236 642 296 652 368 656
          C 360 596 336 536 312 476 Z`,
    vamp: `M 566 386 C 520 420 482 470 462 530 C 446 580 442 630 448 668
            C 508 674 574 676 640 676 C 636 596 610 480 566 386 Z`,
    quarter: `M 690 348 L 790 344 C 848 348 890 380 920 424 C 938 452 948 494 952 532
              C 906 506 850 484 780 470 C 730 460 700 420 690 348 Z`,
    collar: `M 690 348 L 790 344 C 812 346 830 352 846 362
             C 812 396 758 412 706 404 C 676 399 668 372 690 348 Z`,
    heel: `M 866 372 C 902 404 930 450 942 500 C 950 536 954 574 950 604
            C 918 592 886 574 856 550 C 880 494 882 430 866 372 Z`,
    lacePanel: { x: 590, y: 396, w: 132, h: 150, rot: -18 },
    eyelets: 4,
    stitch: 'M 300 508 C 380 458 470 428 556 410',
    outsoleTread: true,
  }),

  /** High-top with a tall padded collar. */
  high: (p) => ({
    sole: `M 176 640 C 176 604 214 584 278 580 L 830 586 C 900 588 940 610 942 652
            C 944 700 902 726 838 728 L 288 728 C 216 728 176 692 176 640 Z`,
    midsole: `M 176 640 C 176 604 214 584 278 580 L 830 586 C 900 588 940 610 942 652
              L 942 676 C 938 712 898 726 838 728 L 288 728 C 216 728 176 692 176 640 Z`,
    outsole: `M 200 700 C 230 720 268 728 312 728 L 838 728 C 892 727 930 712 940 692
              C 936 716 900 728 838 730 L 300 730 C 252 730 218 720 200 700 Z`,
    upper: `M 182 636 C 196 578 240 520 312 476 C 386 430 478 402 566 386
            C 616 378 660 364 696 344 L 742 300 C 772 266 820 254 866 268
            C 912 282 934 320 938 372 C 944 452 948 528 950 596
            C 950 616 946 630 938 640 C 860 664 700 676 540 676
            C 380 676 240 662 182 636 Z`,
    toe: `M 312 476 C 250 512 210 566 196 626 C 236 642 296 652 368 656
          C 360 596 336 536 312 476 Z`,
    vamp: `M 566 386 C 520 420 482 470 462 530 C 446 580 442 630 448 668
            C 508 674 574 676 640 676 C 636 596 610 480 566 386 Z`,
    quarter: `M 696 344 L 742 300 C 772 266 820 254 866 268 C 900 278 922 304 932 344
              C 884 330 830 328 778 336 C 738 342 710 350 696 344 Z`,
    collar: `M 742 300 C 772 266 820 254 866 268 C 892 276 910 292 920 314
             C 880 300 826 300 782 312 C 752 320 736 312 742 300 Z`,
    heel: `M 900 300 C 928 336 942 392 946 456 C 950 520 952 566 950 606
            C 920 594 890 574 862 550 C 886 490 900 380 900 300 Z`,
    lacePanel: { x: 560, y: 330, w: 130, h: 190, rot: -16 },
    eyelets: 5,
    stitch: 'M 300 508 C 380 458 470 428 556 410',
    outsoleTread: true,
  }),

  /** Modern running shoe with a sculpted foam midsole. */
  runner: (p) => ({
    sole: `M 168 628 C 164 588 206 560 274 552 L 800 556 C 884 558 936 584 940 634
            C 944 692 896 722 826 724 L 282 724 C 206 724 172 686 168 628 Z`,
    midsole: `M 168 628 C 164 588 206 560 274 552 L 800 556 C 884 558 936 584 940 634
              C 943 664 926 688 896 704 C 830 722 700 728 540 728
              C 380 728 236 716 186 690 C 172 678 166 654 168 628 Z`,
    outsole: `M 186 690 C 236 716 380 728 540 728 C 700 728 830 722 896 704
              C 920 692 934 668 940 640 C 944 684 896 722 826 724 L 282 724
              C 222 722 176 706 186 690 Z`,
    upper: `M 178 622 C 190 560 236 504 312 462 C 392 418 486 394 574 382
            C 622 376 664 366 698 348 L 792 342 C 852 344 896 374 924 418
            C 950 458 958 512 952 560 C 949 594 942 612 934 624
            C 856 648 700 660 540 660 C 380 660 238 646 178 622 Z`,
    toe: `M 312 462 C 248 500 208 556 194 612 C 234 630 294 640 366 644
          C 358 582 334 518 312 462 Z`,
    vamp: `M 574 382 C 526 416 488 466 468 526 C 452 576 448 624 454 660
            C 514 666 578 668 642 668 C 638 588 612 472 574 382 Z`,
    quarter: `M 698 348 L 792 342 C 852 344 896 374 924 418 C 940 444 950 484 952 520
              C 906 494 848 472 776 458 C 726 448 700 410 698 348 Z`,
    collar: `M 698 348 L 792 342 C 818 344 840 352 858 364
             C 820 394 764 408 712 398 C 682 392 684 356 698 348 Z`,
    heel: `M 872 366 C 906 400 932 446 944 496 C 952 534 954 572 950 604
            C 918 592 886 574 856 550 C 878 494 882 424 872 366 Z`,
    lacePanel: { x: 584, y: 388, w: 130, h: 150, rot: -18 },
    eyelets: 4,
    stitch: 'M 300 494 C 380 444 470 414 556 396',
    outsoleTread: false,
  }),

  /** Soft-soled court shoe with a low, clean profile. */
  slip: (p) => ({
    sole: `M 176 648 C 176 618 210 600 268 596 L 832 602 C 898 604 938 624 940 660
            C 942 700 902 722 840 724 L 286 724 C 216 724 176 694 176 648 Z`,
    midsole: `M 176 648 C 176 618 210 600 268 596 L 832 602 C 898 604 938 624 940 660
              C 942 682 932 700 912 712 C 860 724 700 730 540 730
              C 380 730 250 722 196 704 C 180 692 174 672 176 648 Z`,
    outsole: `M 196 704 C 250 722 380 730 540 730 C 700 730 860 724 912 712
              C 926 702 936 688 940 670 C 942 700 902 722 840 724 L 286 724
              C 226 724 180 714 196 704 Z`,
    upper: `M 182 642 C 198 590 240 538 310 498 C 386 454 480 424 570 406
            C 620 396 664 386 700 372 L 792 368 C 850 370 894 398 920 442
            C 946 484 954 540 948 588 C 945 612 938 630 930 642
            C 856 662 700 674 540 674 C 380 674 238 662 182 642 Z`,
    toe: `M 310 498 C 252 532 212 580 198 632 C 238 648 296 658 366 662
          C 358 600 334 544 310 498 Z`,
    vamp: `M 570 406 C 524 436 488 484 468 540 C 452 584 448 628 454 668
            C 514 674 578 676 640 676 C 636 604 610 492 570 406 Z`,
    quarter: `M 700 372 L 792 368 C 850 370 894 398 920 442 C 936 470 946 510 948 548
              C 902 524 846 504 776 492 C 728 484 702 440 700 372 Z`,
    collar: `M 700 372 L 792 368 C 816 370 836 376 852 388
             C 816 414 764 426 714 416 C 686 410 690 382 700 372 Z`,
    heel: `M 868 392 C 902 424 928 468 940 518 C 948 554 950 588 946 616
            C 916 606 886 590 858 566 C 878 514 882 446 868 392 Z`,
    lacePanel: null,
    eyelets: 0,
    elastic: { x: 640, y: 470, w: 120, h: 40 },
    stitch: 'M 300 526 C 380 480 470 450 556 432',
    outsoleTread: false,
  }),

  /** Formal derby / oxford with a low profile and a welt. */
  oxford: (p) => ({
    sole: `M 186 662 C 186 640 214 626 264 622 L 838 626 C 892 627 926 642 928 668
            C 930 696 898 714 846 716 L 296 716 C 232 716 186 694 186 662 Z`,
    midsole: `M 186 662 C 186 640 214 626 264 622 L 838 626 C 892 627 926 642 928 668
              C 929 682 924 694 914 704 C 858 716 700 722 560 722
              C 420 722 268 716 212 700 C 194 692 184 678 186 662 Z`,
    outsole: `M 212 700 C 268 716 420 722 560 722 C 700 722 858 716 914 704
              C 922 694 927 682 928 672 C 926 696 898 714 846 716 L 296 716
              C 240 716 200 712 186 696 C 192 700 202 702 212 700 Z`,
    upper: `M 192 656 C 208 606 248 556 314 518 C 388 476 480 446 570 428
            C 622 418 666 408 702 392 L 792 386 C 852 388 896 414 922 456
            C 946 494 954 544 948 590 C 945 616 938 636 930 648
            C 856 668 700 680 540 680 C 380 680 244 668 192 656 Z`,
    toe: `M 314 518 C 254 552 214 602 200 646 C 240 660 298 670 368 674
          C 360 616 338 562 314 518 Z`,
    vamp: `M 570 428 C 522 458 486 506 466 560 C 450 604 446 646 452 676
            C 512 682 578 684 642 684 C 638 610 612 508 570 428 Z`,
    quarter: `M 702 392 L 792 386 C 852 388 896 414 922 456 C 938 482 948 518 950 554
              C 904 530 848 510 778 498 C 730 490 704 448 702 392 Z`,
    collar: `M 702 392 L 792 386 C 814 388 832 394 848 404
             C 814 428 764 438 716 428 C 690 422 692 400 702 392 Z`,
    heel: `M 868 408 C 900 438 926 480 938 526 C 946 560 948 592 944 618
            C 916 608 886 592 858 570 C 878 522 882 458 868 408 Z`,
    lacePanel: { x: 566, y: 436, w: 120, h: 110, rot: -16 },
    eyelets: 3,
    stitch: 'M 302 548 C 380 502 470 470 556 452',
    outsoleTread: false,
    welt: true,
  }),

  /** Trail shoe with a lugged outsole and a protective rand. */
  trail: (p) => ({
    sole: `M 162 636 C 158 594 202 566 272 558 L 798 562 C 884 564 936 590 940 642
            C 944 702 894 730 824 732 L 276 732 C 198 732 166 690 162 636 Z`,
    midsole: `M 162 636 C 158 594 202 566 272 558 L 798 562 C 884 564 936 590 940 642
              C 943 674 924 700 892 716 C 826 734 700 738 540 738
              C 380 738 232 726 182 698 C 168 684 160 662 162 636 Z`,
    outsole: `M 182 698 C 232 726 380 738 540 738 C 700 738 826 734 892 716
              C 918 704 934 678 940 650 C 944 696 894 730 824 732 L 276 732
              C 214 732 168 712 182 698 Z`,
    upper: `M 172 628 C 186 562 234 502 312 458 C 396 412 490 388 578 376
            C 626 370 668 360 702 342 L 796 336 C 856 338 900 368 928 414
            C 954 456 962 512 956 562 C 953 596 946 616 936 628
            C 858 652 700 664 540 664 C 380 664 232 650 172 628 Z`,
    toe: `M 312 458 C 248 496 208 554 194 614 C 234 632 294 642 366 646
          C 358 582 334 514 312 458 Z`,
    vamp: `M 578 376 C 530 410 492 462 472 522 C 456 572 452 622 458 660
            C 518 666 580 668 644 668 C 640 586 614 466 578 376 Z`,
    quarter: `M 702 342 L 796 336 C 856 338 900 368 928 414 C 944 442 954 482 956 520
              C 910 494 850 472 778 458 C 728 448 704 404 702 342 Z`,
    collar: `M 702 342 L 796 336 C 822 338 842 344 858 356
             C 820 386 764 400 712 390 C 684 384 690 350 702 342 Z`,
    heel: `M 876 358 C 910 394 936 442 948 492 C 956 532 958 570 954 602
            C 922 592 890 574 860 550 C 882 492 888 418 876 358 Z`,
    lacePanel: { x: 588, y: 382, w: 130, h: 150, rot: -18 },
    eyelets: 4,
    stitch: 'M 300 490 C 380 440 470 410 556 392',
    outsoleTread: true,
    lugs: true,
    rand: true,
  }),

  /** Ankle boot with a tall shaft and a stacked heel. */
  boot: (p) => ({
    sole: `M 186 656 C 186 630 216 616 268 612 L 838 616 C 894 617 928 634 930 662
            C 932 694 898 714 844 716 L 296 716 C 230 716 186 692 186 656 Z`,
    midsole: `M 186 656 C 186 630 216 616 268 612 L 838 616 C 894 617 928 634 930 662
              C 931 678 926 692 916 702 C 860 716 700 722 560 722
              C 420 722 266 716 210 698 C 192 688 184 674 186 656 Z`,
    heel: `M 838 640 L 928 640 C 928 676 906 700 856 708 L 838 704 Z`,
    outsole: `M 210 698 C 266 716 420 722 560 722 C 700 722 860 716 916 702
              C 924 692 929 678 930 662 C 930 692 898 714 844 716 L 296 716
              C 238 716 196 710 186 694 C 192 698 200 700 210 698 Z`,
    upper: `M 192 650 C 210 600 252 552 320 516 C 396 476 488 448 576 430
            C 628 420 668 410 700 396 L 762 372 C 786 340 828 322 872 328
            C 916 334 936 366 938 410 C 942 492 946 560 948 620
            C 948 632 944 644 936 652 C 858 672 700 684 540 684
            C 380 684 244 668 192 650 Z`,
    toe: `M 320 516 C 256 552 214 604 200 644 C 240 658 298 668 368 672
          C 360 610 340 556 320 516 Z`,
    vamp: `M 576 430 C 526 462 490 508 470 562 C 454 604 450 646 456 676
            C 514 682 578 684 642 684 C 638 608 612 500 576 430 Z`,
    quarter: `M 700 396 L 762 372 C 786 340 828 322 872 328 C 898 334 918 350 930 374
              C 890 356 840 350 790 358 C 752 364 718 392 700 396 Z`,
    collar: `M 762 372 C 786 340 828 322 872 328 C 896 334 914 346 926 364
             C 892 344 840 340 796 350 C 768 356 756 368 762 372 Z`,
    shaft: `M 928 400 C 936 470 942 552 946 616 C 947 632 942 646 934 654
            C 902 640 874 620 848 596 C 872 540 876 440 872 372
            C 900 376 918 386 928 400 Z`,
    lacePanel: { x: 600, y: 420, w: 110, h: 160, rot: -14 },
    eyelets: 4,
    stitch: 'M 308 546 C 386 502 476 472 560 454',
    outsoleTread: false,
    welt: true,
  }),
};

/* ------------------------------------------------------------------ */
/* Renderer                                                            */
/* ------------------------------------------------------------------ */

function renderShoe({ archetype, colour, accent }) {
  const g = ARCHETYPES[archetype]();
  const upper = colour;
  const upperLight = lighten(colour, 0.16);
  const upperDark = darken(colour, 0.26);
  const panel = darken(colour, 0.1);
  const sole = lighten(colour, 0.72);
  const outsole = darken(colour, 0.55);
  const accentCol = accent ?? '#b45309';

  const parts = [];

  parts.push(`<path d="${g.sole}" fill="${sole}"/>`);
  if (g.midsole) parts.push(`<path d="${g.midsole}" fill="${lighten(colour, 0.84)}"/>`);
  if (g.outsole) parts.push(`<path d="${g.outsole}" fill="${outsole}"/>`);

  parts.push(`<path d="${g.upper}" fill="${upper}"/>`);
  if (g.toe) parts.push(`<path d="${g.toe}" fill="${upperLight}"/>`);
  if (g.vamp) parts.push(`<path d="${g.vamp}" fill="${panel}"/>`);
  if (g.quarter) parts.push(`<path d="${g.quarter}" fill="${darken(colour, 0.22)}"/>`);
  if (g.shaft) parts.push(`<path d="${g.shaft}" fill="${darken(colour, 0.18)}"/>`);
  if (g.heel) parts.push(`<path d="${g.heel}" fill="${upperDark}"/>`);
  if (g.collar) parts.push(`<path d="${g.collar}" fill="${darken(colour, 0.34)}"/>`);
  if (g.rand)
    parts.push(
      `<path d="M 190 606 C 250 630 330 642 420 646 L 420 668 C 320 664 236 650 190 626 Z" fill="${accentCol}" opacity="0.85"/>`,
    );

  // Lace panel + eyelets. The panel is nudged down and left of its archetype
  // position so it sits on the vamp rather than over the collar.
  if (g.lacePanel) {
    const raw = g.lacePanel;
    const x = raw.x - 62;
    const y = raw.y + 42;
    const w = raw.w * 0.88;
    const h = raw.h * 0.84;
    const rot = raw.rot + 4;
    parts.push(
      `<g transform="translate(${x} ${y}) rotate(${rot})">
         <rect x="0" y="0" width="${w}" height="${h}" rx="${w / 3}" fill="${darken(colour, 0.2)}" opacity="0.85"/>
         ${Array.from({ length: g.eyelets }, (_, i) => {
           const ey = (h / (g.eyelets + 1)) * (i + 1);
           return `<circle cx="${w * 0.28}" cy="${ey.toFixed(1)}" r="4.5" fill="${accentCol}"/>
                   <circle cx="${w * 0.72}" cy="${ey.toFixed(1)}" r="4.5" fill="${accentCol}"/>`;
         }).join('')}
         ${Array.from({ length: g.eyelets - 1 }, (_, i) => {
           const ey = (h / (g.eyelets + 1)) * (i + 1);
           const ey2 = (h / (g.eyelets + 1)) * (i + 2);
           return `<path d="M ${w * 0.28} ${ey.toFixed(1)} L ${w * 0.72} ${ey2.toFixed(1)}" stroke="${lighten(colour, 0.6)}" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>
                   <path d="M ${w * 0.72} ${ey.toFixed(1)} L ${w * 0.28} ${ey2.toFixed(1)}" stroke="${lighten(colour, 0.6)}" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>`;
         }).join('')}
       </g>`,
    );
  }

  if (g.elastic) {
    const { x, y, w, h } = g.elastic;
    parts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${darken(colour, 0.45)}"/>`,
    );
  }

  // Welt line (formal / boot)
  if (g.welt) {
    parts.push(
      `<path d="M 190 660 C 300 686 480 696 700 696 C 830 696 920 688 946 674" fill="none" stroke="${darken(colour, 0.5)}" stroke-width="5" opacity="0.75"/>`,
    );
  }

  // Stitch line
  if (g.stitch) {
    parts.push(
      `<path d="${g.stitch}" fill="none" stroke="${darken(colour, 0.4)}" stroke-width="3" stroke-dasharray="10 9" opacity="0.6"/>`,
    );
  }

  // Outsole tread
  if (g.outsoleTread) {
    parts.push(
      Array.from({ length: 16 }, (_, i) => {
        const x = 220 + i * 46;
        return `<path d="M ${x} 726 l 0 -16" stroke="${darken(colour, 0.65)}" stroke-width="9" stroke-linecap="round" opacity="0.55"/>`;
      }).join(''),
    );
  }

  // Trail lugs
  if (g.lugs) {
    parts.push(
      Array.from({ length: 13 }, (_, i) => {
        const x = 210 + i * 56;
        const h = i % 2 === 0 ? 20 : 13;
        return `<path d="M ${x} 730 l 0 -${h}" stroke="${darken(colour, 0.68)}" stroke-width="13" stroke-linecap="round" opacity="0.65"/>`;
      }).join(''),
    );
  }

  return parts.join('\n      ');
}

function svgFor({ archetype, colour, name, colourName }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200" role="img" aria-label="${name} in ${colourName}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="72%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#f2efea"/>
    </radialGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#1c1917" stop-opacity="0.26"/>
      <stop offset="70%" stop-color="#1c1917" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#1c1917" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="60%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="1200" fill="url(#bg)"/>
  <ellipse cx="590" cy="792" rx="420" ry="42" fill="url(#shadow)"/>
  <g>
      ${renderShoe({ archetype, colour })}
  </g>
  <path d="M 182 636 C 196 578 240 520 312 476 C 386 430 478 402 566 386 C 612 378 654 366 690 348 L 790 344 C 848 348 890 380 920 424 C 948 466 958 520 954 566 C 951 602 944 624 938 640 C 860 664 700 676 540 676 C 380 676 240 662 182 636 Z" fill="url(#sheen)" opacity="0.5"/>
</svg>
`;
}

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

const COLOURS = {
  bone: { name: 'Bone', hex: '#E7E1D8' },
  onyx: { name: 'Onyx', hex: '#2B2926' },
  slate: { name: 'Slate', hex: '#5C646B' },
  clay: { name: 'Clay', hex: '#B0714A' },
  moss: { name: 'Moss', hex: '#5C6A4E' },
  sand: { name: 'Sand', hex: '#D8C3A5' },
  ink: { name: 'Ink', hex: '#1F2A44' },
  ember: { name: 'Ember', hex: '#A8482C' },
};

const ITEMS = [
  { file: 'cairn-ridge-low-bone', archetype: 'court', colour: 'bone', name: 'Cairn Ridge Low' },
  { file: 'cairn-ridge-low-onyx', archetype: 'court', colour: 'onyx', name: 'Cairn Ridge Low' },
  { file: 'cairn-ridge-low-slate', archetype: 'court', colour: 'slate', name: 'Cairn Ridge Low' },
  { file: 'cairn-ridge-high-onyx', archetype: 'high', colour: 'onyx', name: 'Cairn Ridge High' },
  { file: 'cairn-ridge-high-bone', archetype: 'high', colour: 'bone', name: 'Cairn Ridge High' },
  { file: 'meridian-runner-2-slate', archetype: 'runner', colour: 'slate', name: 'Meridian Runner 2' },
  { file: 'meridian-runner-2-ember', archetype: 'runner', colour: 'ember', name: 'Meridian Runner 2' },
  { file: 'meridian-runner-2-bone', archetype: 'runner', colour: 'bone', name: 'Meridian Runner 2' },
  { file: 'meridian-runner-3-ink', archetype: 'runner', colour: 'ink', name: 'Meridian Runner 3' },
  { file: 'meridian-runner-3-onyx', archetype: 'runner', colour: 'onyx', name: 'Meridian Runner 3' },
  { file: 'vale-court-low-sand', archetype: 'court', colour: 'sand', name: 'Vale Court Low' },
  { file: 'vale-court-low-onyx', archetype: 'court', colour: 'onyx', name: 'Vale Court Low' },
  { file: 'vale-court-low-clay', archetype: 'court', colour: 'clay', name: 'Vale Court Low' },
  { file: 'vale-court-slip-sand', archetype: 'slip', colour: 'sand', name: 'Vale Court Slip' },
  { file: 'vale-court-slip-bone', archetype: 'slip', colour: 'bone', name: 'Vale Court Slip' },
  { file: 'vale-court-slip-moss', archetype: 'slip', colour: 'moss', name: 'Vale Court Slip' },
  { file: 'halland-oxford-onyx', archetype: 'oxford', colour: 'onyx', name: 'Halland Oxford' },
  { file: 'halland-oxford-clay', archetype: 'oxford', colour: 'clay', name: 'Halland Oxford' },
  { file: 'halland-derby-onyx', archetype: 'oxford', colour: 'onyx', name: 'Halland Derby' },
  { file: 'terraflex-trail-moss', archetype: 'trail', colour: 'moss', name: 'Terraflex Trail' },
  { file: 'terraflex-trail-onyx', archetype: 'trail', colour: 'onyx', name: 'Terraflex Trail' },
  { file: 'terraflex-trail-ember', archetype: 'trail', colour: 'ember', name: 'Terraflex Trail' },
  { file: 'terraflex-all-terrain-slate', archetype: 'trail', colour: 'slate', name: 'Terraflex All-Terrain' },
  { file: 'terraflex-all-terrain-moss', archetype: 'trail', colour: 'moss', name: 'Terraflex All-Terrain' },
  { file: 'terraflex-all-terrain-sand', archetype: 'trail', colour: 'sand', name: 'Terraflex All-Terrain' },
  { file: 'northhaven-boot-clay', archetype: 'boot', colour: 'clay', name: 'Northhaven Boot' },
  { file: 'northhaven-boot-onyx', archetype: 'boot', colour: 'onyx', name: 'Northhaven Boot' },
  { file: 'atlas-hi-top-bone', archetype: 'high', colour: 'bone', name: 'Atlas Hi-Top' },
  { file: 'atlas-hi-top-ink', archetype: 'high', colour: 'ink', name: 'Atlas Hi-Top' },
  { file: 'atlas-hi-top-moss', archetype: 'high', colour: 'moss', name: 'Atlas Hi-Top' },
  { file: 'lumen-slip-on-bone', archetype: 'slip', colour: 'bone', name: 'Lumen Slip-On' },
  { file: 'lumen-slip-on-clay', archetype: 'slip', colour: 'clay', name: 'Lumen Slip-On' },
  { file: 'lumen-slip-on-ink', archetype: 'slip', colour: 'ink', name: 'Lumen Slip-On' },
  { file: 'summit-down-boot-onyx', archetype: 'boot', colour: 'onyx', name: 'Summit Down Boot' },
  { file: 'summit-down-boot-ember', archetype: 'boot', colour: 'ember', name: 'Summit Down Boot' },
];

/* ------------------------------------------------------------------ */

fs.mkdirSync(OUT, { recursive: true });

for (const item of ITEMS) {
  const colour = COLOURS[item.colour];
  const svg = svgFor({
    archetype: item.archetype,
    colour: colour.hex,
    name: item.name,
    colourName: colour.name,
  });
  fs.writeFileSync(path.join(OUT, `${item.file}.svg`), svg);
}

// Placeholder used when a product has no image yet.
fs.writeFileSync(
  path.join(OUT, 'placeholder.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200" role="img" aria-label="Product image coming soon">
  <rect width="1200" height="1200" fill="#f5f3f0"/>
  <path d="M430 690 L540 780 L770 420 L660 330 Z" fill="#e7e5e4"/>
</svg>
`,
);

process.stdout.write(`generated ${ITEMS.length + 1} product illustrations in ${OUT}\n`);
