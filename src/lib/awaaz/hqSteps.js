export function takeHeaviest(steps) {
    if (!steps.length)
        return false;
    let i = 0;
    steps.forEach((x, j) => { if (x.weight > steps[i].weight)
        i = j; });
    steps.splice(i, 1)[0].off();
    return true;
}
export function takeAll(steps) { while (takeHeaviest(steps)) { } }
export function speedCheck(frames, seconds, minFps) {
    if (!(seconds > 0))
        return null;
    const fps = frames / seconds;
    return { fps, pass: fps >= minFps };
}
