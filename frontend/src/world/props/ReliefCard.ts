import { HeldSheet, flat, foldedPage, picture } from "./HeldSheet";
import { HAND, INK } from "./paper";
import { thumbPrint } from "./thumb";

/** The card of the old woman, in metres. */
export const CARD = { wide: 0.2, high: 0.145 };
const THICK = 0.0014;

/** ত্রাণের কার্ড: it says that she has got rice in both months, but she never did. */
export class ReliefCard extends HeldSheet {
  static async print(): Promise<ReliefCard> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    return new ReliefCard();
  }

  private constructor() {
    const front = cardFront();
    super(CARD.wide, foldedPage(CARD, front));
    const card = flat([CARD.wide, CARD.high], THICK, front);
    card.position.set(CARD.wide / 2, THICK / 2, 0);
    card.castShadow = true;
    this.root.add(card);
    this.hide();
  }

  get thick(): number {
    return THICK;
  }
}

function cardFront() {
  return picture(1000, 725, "#e3ecd2", (c) => {
    const green = "#1c5b38";
    c.strokeStyle = green;
    c.lineWidth = 10;
    c.strokeRect(20, 20, 960, 685);
    c.fillStyle = green;
    c.fillRect(20, 20, 960, 112);
    c.textAlign = "center";
    c.fillStyle = "#f3f4e2";
    c.font = `700 74px ${HAND}`;
    c.fillText("ত্রাণের কার্ড", 500, 103);
    c.textAlign = "left";
    const write = (text: string, x: number, y: number, size: number, color = INK) => {
      c.fillStyle = color;
      c.font = `600 ${size}px ${HAND}`;
      c.fillText(text, x, y);
    };
    write("নাম:", 56, 206, 46, green);
    write("জমিলা খাতুন", 160, 206, 52);
    write("গ্রাম:", 610, 206, 46, green);
    write("ভালোপুর", 720, 206, 52);
    write("সই জানেন না, টিপসই দেন", 56, 276, 42, "#7a2a20");
    c.strokeStyle = green;
    c.lineWidth = 4;
    const columns = [40, 330, 600, 960];
    const rows = [306, 378, 528, 682];
    for (const x of columns) line(c, x, rows[0], x, rows[3]);
    for (const y of rows) line(c, columns[0], y, columns[3], y);
    [["মাস", 60], ["চাল", 350], ["টিপসই", 620]].forEach(([t, x]) => write(t as string, x as number, 358, 44, green));
    [["আশ্বিন", 470], ["কার্তিক", 622]].forEach(([month, y]) => {
      write(month as string, 60, y as number, 50);
      write("৩০ কেজি", 350, y as number, 50);
    });
    thumbPrint(c, 700, 453, 126, 11);
    thumbPrint(c, 700, 605, 126, 11);
    write("দেওয়া হলো", 780, 470, 36, "#7a2a20");
    write("দেওয়া হলো", 780, 622, 36, "#7a2a20");
  });
}

function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}
