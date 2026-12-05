"""Animation for scroll-scrub sequences and turntables.

The runner renders frame by frame and calls the scene's animate(ctx, t) with t in [0, 1] before each frame,
so motion is plain Python with real easing curves (no linear keyframes, no handlers to break in -b).
For a .blend or a GLB that should carry keyframes, keyframe_turntable() writes Bezier keys with eased
handles. A scroll-scrub sequence maps scroll to t linearly; put the easing in the motion itself so a steady
scroll still reads as a camera operator's move (ease in, travel, settle), not a robot.
"""
import bpy, math


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lerp(a, b, t): return a + (b - a) * t
def smoothstep(t): t = clamp(t); return t * t * (3 - 2 * t)
def ease_in_out_cubic(t): t = clamp(t); return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2
def ease_out_cubic(t): t = clamp(t); return 1 - (1 - t) ** 3
def ease_in_out_sine(t): t = clamp(t); return -(math.cos(math.pi * t) - 1) / 2
def ease_out_expo(t): t = clamp(t); return 1 if t == 1 else 1 - 2 ** (-10 * t)
def ease_in_out_quint(t): t = clamp(t); return 16 * t ** 5 if t < 0.5 else 1 - (-2 * t + 2) ** 5 / 2


def segment(t, start, end, ease=ease_in_out_cubic):
    """Local eased progress of a sub-move that runs from start to end of the overall t."""
    return ease(clamp((t - start) / max(1e-6, end - start)))


def turntable(pivot, t, degrees=360.0, start_deg=0.0, ease=ease_in_out_sine):
    pivot.rotation_euler.z = math.radians(start_deg + degrees * ease(t))


def keyframe_turntable(pivot, frames=96, degrees=360.0):
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    pivot.rotation_euler.z = 0; pivot.keyframe_insert('rotation_euler', index=2, frame=1)
    pivot.rotation_euler.z = math.radians(degrees); pivot.keyframe_insert('rotation_euler', index=2, frame=frames)
    ad = pivot.animation_data
    if ad and ad.action:
        try:
            for fc in ad.action.fcurves:
                for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.easing = 'EASE_IN_OUT'
        except Exception:
            pass
