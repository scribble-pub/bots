import type { Action } from "@scribble-pub/bot-sdk"

type Point = [number, number]

/** The top-left corner of the first die; the others go in a row to its right. */
const ORIGIN: Point = [20, 20]
const SLOT_WIDTH = 120
/** How many dice the canvas can have, each in a slot of its own. */
export const MAX_DICE = 6
const BLACK = 0x000000ff
const OUTLINE_WIDTH = 2.5
const PIP_WIDTH = 8

// The local IDs of a die are its slot's base plus these, so the slot is all the bot needs to know about it.
const SLOT_IDS = 1000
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

/** Shows a random orientation of the die, for everyone: a random playhead picks any frame with equal odds. */
export function rollDice(slot: number): Action {
    return {
        type: "sp.setPlayhead",
        layerLocalId: slot * SLOT_IDS + PIPS_LAYER,
        playhead: Math.random(),
    }
}

/** Takes the die away. */
export function removeDice(slot: number): Action[] {
    return [
        { type: "sp.removeLayer", localId: slot * SLOT_IDS + PIPS_LAYER },
        { type: "sp.removeLayer", localId: slot * SLOT_IDS + OUTLINE_LAYER },
    ]
}

/**
 * Draws a die in its slot, rolled: its outline, and a layer with a frame per orientation above it. That layer is
 * `manual`, so it shows the orientation the bot picks, apart from any other die.
 */
export function placeDice(slot: number): Action[] {
    const base = slot * SLOT_IDS
    const origin: Point = [ORIGIN[0] + (slot - 1) * SLOT_WIDTH, ORIGIN[1]]
    const line = (
        localId: number,
        frameLocalId: number,
        lineWidth: number,
        points: Point[],
    ): Action => ({
        type: "sp.putObject",
        localId: base + localId,
        frameLocalId: base + frameLocalId,
        objectType: "line.floats",
        rgba: BLACK,
        lineWidth,
        points: points.flatMap(([x, y]) => [origin[0] + x, origin[1] + y]),
    })
    const frames = orientations()
    const actions: Action[] = [
        {
            type: "sp.putLayer",
            localId: base + OUTLINE_LAYER,
            frameLocalIds: [base + OUTLINE_FRAME],
        },
        {
            type: "sp.putLayer",
            localId: base + PIPS_LAYER,
            frameLocalIds: frames.map((_, i) => base + FIRST_PIPS_FRAME + i),
            animationMode: "manual",
            position: { at: "above", layerLocalId: base + OUTLINE_LAYER },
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
    actions.push(rollDice(slot))
    return actions
}
