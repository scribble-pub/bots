import type { Action } from "@scribble-pub/bot-sdk"

type Point = [number, number]

/** The top-left corner of the die. */
const ORIGIN: Point = [20, 20]
const BLACK = 0x000000ff
const OUTLINE_WIDTH = 2.5
const PIP_WIDTH = 8

// The same local IDs on every run: one die per room, which a new run puts in place of the old one.
const OUTLINE_LAYER = 1
const PIPS_LAYER = 2
const OUTLINE_FRAME = 1
const FIRST_PIPS_FRAME = 2
const OUTLINE_OBJECT = 1
const FIRST_PIP_OBJECT = 100
const MAX_PIPS = 20

// An isometric cube with the edges (50, 30), (50, -30), and (0, 60).
const OUTLINE: Point[][] = [
    [
        [50, 0],
        [100, 30],
        [100, 90],
        [50, 120],
        [0, 90],
        [0, 30],
        [50, 0],
    ],
    [
        [0, 30],
        [50, 60],
        [100, 30],
    ],
    [
        [50, 60],
        [50, 120],
    ],
]

/** A visible face: pips go at `center + x * p + y * q`, with (1, 1) on its flatter diagonal. */
type Face = { center: Point; p: Point; q: Point }

const TOP: Face = { center: [50, 30], p: [15, 9], q: [-15, 9] }
const LEFT: Face = { center: [25, 75], p: [15, 9], q: [0, -18] }
const RIGHT: Face = { center: [75, 75], p: [15, -9], q: [0, 18] }

const CORNERS: Point[] = [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
]
const PIPS: Point[][] = [
    [],
    [[0, 0]],
    [
        [-1, -1],
        [1, 1],
    ],
    [
        [-1, -1],
        [0, 0],
        [1, 1],
    ],
    CORNERS,
    [...CORNERS, [0, 0]],
    [...CORNERS, [-1, 0], [1, 0]],
]

/**
 * The 24 ways a die can show its top, left, and right faces. Opposite faces add up to 7, and 1, 2, 3 go
 * counterclockwise around their corner, as on common dice. Seen from a corner, its faces go counterclockwise
 * top, left, right.
 */
function orientations(): [number, number, number][] {
    const result: [number, number, number][] = []
    for (let corner = 0; corner < 8; corner++) {
        // A face per axis: 1, 2, 3 on the positive sides, 6, 5, 4 on the negative ones.
        const negative = [0, 1, 2].map((axis) => (corner >> axis) & 1)
        const faces = negative.map((neg, axis) => (neg ? 6 - axis : axis + 1))
        // Mirroring an odd number of axes turns counterclockwise into clockwise.
        const ccw = negative.filter(Boolean).length % 2 ? [faces[0], faces[2], faces[1]] : faces
        for (let i = 0; i < 3; i++) {
            result.push([ccw[i], ccw[(i + 1) % 3], ccw[(i + 2) % 3]])
        }
    }
    return result.sort((a, b) => a[0] - b[0] || a[1] - b[1])
}

function pips(face: Face, value: number): Point[] {
    return PIPS[value].map(([x, y]) => [
        face.center[0] + x * face.p[0] + y * face.q[0],
        face.center[1] + x * face.p[1] + y * face.q[1],
    ])
}

function line(localId: number, frameLocalId: number, lineWidth: number, points: Point[]): Action {
    return {
        type: "sp.putObject",
        localId,
        frameLocalId,
        objectType: "line.floats",
        rgba: BLACK,
        lineWidth,
        points: points.flatMap(([x, y]) => [ORIGIN[0] + x, ORIGIN[1] + y]),
    }
}

/** Draws a die in the top-left corner: its outline, and a roll layer with a frame per orientation above it. */
export function placeDice(): Action[] {
    const frames = orientations()
    const actions: Action[] = [
        { type: "sp.putLayer", localId: OUTLINE_LAYER, frameLocalIds: [OUTLINE_FRAME] },
        {
            type: "sp.putLayer",
            localId: PIPS_LAYER,
            frameLocalIds: frames.map((_, i) => FIRST_PIPS_FRAME + i),
            animationMode: "roll",
            position: { at: "above", layerLocalId: OUTLINE_LAYER },
        },
        ...OUTLINE.map((points, i) =>
            line(OUTLINE_OBJECT + i, OUTLINE_FRAME, OUTLINE_WIDTH, points),
        ),
    ]
    frames.forEach(([top, left, right], i) => {
        const points = [...pips(TOP, top), ...pips(LEFT, left), ...pips(RIGHT, right)]
        points.forEach((point, j) => {
            actions.push(
                line(FIRST_PIP_OBJECT + i * MAX_PIPS + j, FIRST_PIPS_FRAME + i, PIP_WIDTH, [point]),
            )
        })
    })
    return actions
}
