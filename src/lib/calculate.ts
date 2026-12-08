/**
 * Works out a sum typed in the notes ball's calculator, like "200*360 + 3000" or "18% of 5000" written as
 * "5000*18%": numbers, + − × ÷, brackets and %. Returns null while it isn't a complete sum. No eval.
 */
export function calculate(input: string): number | null {
  const s = input.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, "").replace(/\s+/g, "");
  if (!s || /[^0-9.+\-*/()%]/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];

  const percent = (value: number) => {
    if (peek() !== "%") return value;
    i++;
    return value / 100;
  };
  const factor = (): number => {
    if (peek() === "-") {
      i++;
      return -factor();
    }
    if (peek() === "(") {
      i++;
      const value = sum();
      if (s[i++] !== ")") throw new Error("bracket");
      return percent(value);
    }
    const number = /^\d*\.?\d+/.exec(s.slice(i));
    if (!number) throw new Error("number");
    i += number[0].length;
    return percent(parseFloat(number[0]));
  };
  const product = (): number => {
    let value = factor();
    while (peek() === "*" || peek() === "/") {
      const op = s[i++];
      const next = factor();
      value = op === "*" ? value * next : value / next;
    }
    return value;
  };
  const sum = (): number => {
    let value = product();
    while (peek() === "+" || peek() === "-") {
      const op = s[i++];
      const next = product();
      value = op === "+" ? value + next : value - next;
    }
    return value;
  };

  try {
    const value = sum();
    return i === s.length && Number.isFinite(value) ? Math.round(value * 1e6) / 1e6 : null;
  } catch {
    return null;
  }
}

const SIGNS = "+−×÷";

/**
 * Cleans what is typed or pasted into the calculator: keeps numbers, the signs, brackets, % and a point; writes
 * * / - as × ÷ −; a sign right after another replaces it (so "8××5" can't happen), and a number gets one point.
 * `dropped` says whether anything (letters and the like) was left out.
 */
export function cleanSum(raw: string): { sum: string; dropped: boolean } {
  const mapped = raw.replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−").replace(/x/gi, "×");
  let sum = "";
  let dropped = false;
  for (const ch of mapped) {
    if (/\s|,/.test(ch)) continue;
    if (!/[0-9.%()]/.test(ch) && !SIGNS.includes(ch)) {
      dropped = true;
      continue;
    }
    const last = sum.at(-1) ?? "";
    if (SIGNS.includes(ch)) {
      if (sum === "" && ch !== "−") continue; // only a minus can start a sum
      if (SIGNS.includes(last)) {
        sum = sum.slice(0, -1) + ch; // the new sign replaces the last one
        continue;
      }
    }
    if (ch === ".") {
      const currentNumber = /[0-9.]*$/.exec(sum)?.[0] ?? "";
      if (currentNumber.includes(".")) continue;
    }
    sum += ch;
  }
  return { sum, dropped };
}

/** Why a sum can't be worked out yet, in words for the toast; null when it can. */
export function sumProblem(input: string): string | null {
  if (!input.trim()) return "Type a sum first, like 200 × 360.";
  if (calculate(input) !== null) return null;
  const s = input.replace(/\s+/g, "");
  if (SIGNS.includes(s.at(-1) ?? "")) return "Add a number after the last sign.";
  const open = (s.match(/\(/g) ?? []).length;
  const close = (s.match(/\)/g) ?? []).length;
  if (open !== close) return open > close ? "Close the bracket with )." : "There is a ) without its (.";
  if (/÷0(?![.\d]*[1-9])/.test(s)) return "Can't divide by zero.";
  return "That sum doesn't work out. Check the signs and numbers.";
}
