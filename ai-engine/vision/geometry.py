"""Normalized top-left coordinates shared with the operator editor."""

from datetime import UTC, datetime
from math import dist, hypot, isfinite


def cross(a, b, p):
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def intersects(a, b, c, d):
    return (
        cross(a, b, c) * cross(a, b, d) <= 0
        and cross(c, d, a) * cross(c, d, b) <= 0
        and all(
            max(a[k], b[k]) >= min(c[k], d[k]) and max(c[k], d[k]) >= min(a[k], b[k])
            for k in (0, 1)
        )
    )


def valid(points, kind="Polygon"):
    n = len(points)
    if n > 64 or n < 2 or any(not isfinite(x) or x < 0 or x > 1 for p in points for x in p):
        return False
    if kind == "Line":
        return n == 2 and dist(*points) >= 0.002
    area = 0.0
    for i, a in enumerate(points):
        b = points[(i + 1) % n]
        if dist(a, b) < 0.002:
            return False
        area += a[0] * b[1] - a[1] * b[0]
        for j in range(i + 2, n):
            if i == 0 and j == n - 1:
                continue
            if intersects(a, b, points[j], points[(j + 1) % n]):
                return False
    return abs(area) > 0.001


def inside(points, p):
    return (
        sum(
            (a[1] > p[1]) != (b[1] > p[1]) and (cross(a, b, p) > 0) == (b[1] > a[1])
            for a, b in zip(points, points[1:] + points[:1], strict=True)
        )
        % 2
        == 1
    )


def edge_distance(a, b, p):
    x, y = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y)))
    return hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y)


def scheduled(zone, ms):
    start, end = zone.get("start"), zone.get("end")
    if not start or not end:
        return True
    clock = datetime.fromtimestamp(ms / 1000, UTC).strftime("%H:%M")
    return start <= clock < end if start < end else clock >= start or clock < end


class Boundary:
    """Keep the last stable position through the tolerance band."""

    def __init__(self, zone, cooldown):
        self.zone = zone
        self.cooldown = cooldown * 1000
        self.last: dict[str, int] = {}
        self.position = None
        self.side = None
        self.entered = None
        self.dwelled = False

    def move(self, p, ms):
        z = self.zone
        if not z["enabled"] or not scheduled(z, ms):
            self.position = self.side = self.entered = None
            return []
        points = z["points"]
        tol = z["tolerance"]
        line = z["kind"] == "Line"
        edges = list(zip(points, points[1:] + points[:1], strict=True))
        if line:
            a, b = points
            signed = cross(a, b, p) / dist(a, b)
            if abs(signed) <= tol:
                return []
            side = signed > 0
        else:
            if any(edge_distance(a, b, p) <= tol for a, b in edges):
                return []
            side = inside(points, p)
        candidates = []
        if self.position is not None:
            if side != self.side and (not line or intersects(self.position, p, *points)):
                candidates.append("Entry" if side else "Exit")
            elif not line and not side and not self.side:
                # A single step can traverse both sides of a narrow polygon.
                if any(
                    cross(self.position, p, a) * cross(self.position, p, b) < 0
                    and cross(a, b, self.position) * cross(a, b, p) < 0
                    for a, b in edges
                ):
                    candidates.extend(["Entry", "Exit"])
        if not line and side:
            if self.entered is None:
                self.entered = ms
                self.dwelled = False
            if z["dwell"] and ms - self.entered >= z["dwell"] * 1000 and not self.dwelled:
                candidates.append("Dwell")
                self.dwelled = True
        else:
            self.entered = None
        self.position, self.side = p, side
        result = []
        for kind in candidates:
            if kind != "Dwell" and z["direction"] not in ("Both", kind):
                continue
            if kind not in self.last or ms - self.last[kind] >= self.cooldown:
                result.append(kind)
                self.last[kind] = ms
        return result
