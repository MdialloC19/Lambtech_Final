const optimisation = async (req, res) => {
    const { point } = req.body || {};
    const validPoint = (value) =>
        Array.isArray(value) &&
        value.length === 2 &&
        value.every(Number.isFinite) &&
        Math.abs(value[0]) <= 180 &&
        Math.abs(value[1]) <= 90;

    if (!Array.isArray(point) || point.length !== 2 || !point.every(validPoint)) {
        return res.status(400).json({
            error: "point must contain two [longitude, latitude] coordinate pairs",
        });
    }

    if (!process.env.GRAPHHOPPER_API_KEY) {
        return res.status(503).json({ error: "Routing service is not configured" });
    }

    const query = new URLSearchParams({ key: process.env.GRAPHHOPPER_API_KEY });
    try {
        const response = await fetch(`https://graphhopper.com/api/1/route?${query}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(10000),
            body: JSON.stringify({
                profile: "bike",
                points: point,
                snap_preventions: ["motorway", "ferry", "tunnel"],
                details: ["road_class", "surface"],
            }),
        });

        if (!response.ok) {
            return res.status(502).json({ error: "Routing service failed" });
        }

        return res.status(200).json(await response.json());
    } catch (error) {
        const timedOut = error.name === "TimeoutError" || error.name === "AbortError";
        return res.status(timedOut ? 504 : 502).json({
            error: timedOut ? "Routing service timed out" : "Routing service failed",
        });
    }
};

module.exports = optimisation;
