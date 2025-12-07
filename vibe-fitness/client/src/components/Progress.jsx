import { useState, useEffect } from 'react';
import { API_BASE } from '../config';

export default function Progress() {
    const [weights, setWeights] = useState([]);
    const [workouts, setWorkouts] = useState([]);
    const [newWeight, setNewWeight] = useState('');
    const [loading, setLoading] = useState(true);
    const [showAllWk, setShowAllWk] = useState(false);
    const [selected, setSelected] = useState(null);
    const [logs, setLogs] = useState([]);

    const fetchData = async () => {
        try {
            const [wRes, wkRes] = await Promise.all([
                fetch(`${API_BASE}/api/logs?type=weight`).then(r => r.json()),
                fetch(`${API_BASE}/api/workouts?limit=50`).then(r => r.json())
            ]);
            setWeights(wRes || []);
            // Synthesize IDs for workouts if missing, matching the format used in WorkoutPlayer
            const processedWorkouts = (wkRes || []).map(w => ({
                ...w,
                id: w.id || `plan-${w.date}`
            }));
            setWorkouts(processedWorkouts.reverse()); // Newest first
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    useEffect(() => { fetchData(); }, []);

    const logWeight = async () => {
        const val = parseFloat(newWeight);
        if (!val || val <= 0) return;
        try {
            await fetch(`${API_BASE}/api/log`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'weight', value: val, date: new Date().toISOString() })
            });
            setNewWeight('');
            setWeights([...weights, { id: Date.now(), value: val, date: new Date().toISOString(), type: 'weight' }]);
        } catch (e) { console.error(e); }
    };

    const viewWorkout = async (w) => {
        try {
            const res = await fetch(`${API_BASE}/api/logs?workoutId=${w.id}`);
            setLogs(await res.json());
            setSelected(w);
        } catch (e) { console.error(e); }
    };

    if (loading) return <div style={{ padding: '24px', textAlign: 'center' }}>Loading...</div>;

    const displayWk = showAllWk ? workouts : workouts.slice(0, 5);

    // Prepare chart data (sorted by date)
    const chartData = [...weights]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map(w => ({
            ...w,
            dateStr: new Date(w.date).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })
        }));

    // SVG Chart Calculations
    const graphHeight = 150;
    const graphWidth = 1000;
    const minVal = chartData.length ? Math.min(...chartData.map(w => w.value)) - 5 : 0;
    const maxVal = chartData.length ? Math.max(...chartData.map(w => w.value)) + 5 : 100;
    const valRange = maxVal - minVal || 1;

    const getX = (i) => (i / (Math.max(chartData.length - 1, 1))) * graphWidth;
    const getY = (val) => graphHeight - ((val - minVal) / valRange) * graphHeight;

    let pathD = "";
    let areaD = "";

    if (chartData.length > 0) {
        const points = chartData.map((w, i) => `${getX(i)},${getY(w.value)}`);
        pathD = `M ${points.join(' L ')}`;
        areaD = `${pathD} L ${graphWidth},${graphHeight} L 0,${graphHeight} Z`;
    }

    return (
        <div className="animate-fade-in" style={{ padding: '16px', paddingBottom: '120px' }}>
            <h1 style={{ marginBottom: '20px', fontSize: '2rem' }}>Progress</h1>

            {/* Weight Tracker Card */}
            <div className="card-base" style={{ padding: '24px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Weight Trend</h2>
                </div>

                {chartData.length > 0 ? (
                    <div style={{ width: '100%', marginBottom: '24px', overflow: 'hidden' }}>
                        <svg viewBox={`0 0 ${graphWidth} ${graphHeight}`} preserveAspectRatio="none" style={{ width: '100%', height: '150px', overflow: 'visible' }}>
                            <defs>
                                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#ff9000" stopOpacity="0.3" />
                                    <stop offset="100%" stopColor="#ff9000" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            <path d={areaD} fill="url(#chartGradient)" />
                            <path d={pathD} fill="none" stroke="#ff9000" strokeWidth="4" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
                            {chartData.map((w, i) => (
                                <circle key={i} cx={getX(i)} cy={getY(w.value)} r="4" fill="#ff9000" />
                            ))}
                        </svg>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{chartData[0].dateStr}</span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{chartData[chartData.length - 1].dateStr}</span>
                        </div>
                    </div>
                ) : (
                    <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        No data yet. Start tracking!
                    </div>
                )}

                <div className="input-group">
                    <div style={{ position: 'relative', flex: 1 }}>
                        <input
                            type="number"
                            inputMode="decimal"
                            className="input-modern"
                            placeholder="Current Weight (lbs)"
                            value={newWeight}
                            onChange={(e) => setNewWeight(e.target.value)}
                        />
                    </div>
                    <button onClick={logWeight} className="btn-primary" style={{ whiteSpace: 'nowrap' }}>
                        Log Entry
                    </button>
                </div>
            </div>

            {/* Workout History Card */}
            <div className="card-base" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h2 style={{ fontSize: '1.2rem', margin: 0 }}>History</h2>
                    <button onClick={() => setShowAllWk(!showAllWk)} style={{ background: 'transparent', color: 'var(--accent-primary)', fontSize: '0.8rem', fontWeight: '500' }}>
                        {showAllWk ? 'Show Less' : 'View All'}
                    </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {displayWk.length === 0 ? (
                        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>No workouts yet.</p>
                    ) : (
                        displayWk.map(w => (
                            <div key={w.id} onClick={() => viewWorkout(w)} style={{
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                padding: '16px', borderRadius: '12px', cursor: 'pointer',
                                background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.02)'
                            }}>
                                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                                    <div style={{
                                        display: 'flex', flexDirection: 'column', alignItems: 'center',
                                        background: 'rgba(255,255,255,0.05)', padding: '6px 10px', borderRadius: '8px', minWidth: '45px'
                                    }}>
                                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                                            {new Date(w.completedAt || w.date).toLocaleDateString(undefined, { month: 'short' })}
                                        </span>
                                        <span style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>
                                            {new Date(w.completedAt || w.date).getDate()}
                                        </span>
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: '600', fontSize: '1rem', marginBottom: '2px' }}>{w.title}</div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                            Completed
                                        </div>
                                    </div>
                                </div>
                                <span style={{ color: 'var(--text-secondary)' }}>›</span>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Detail Modal */}
            {selected && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.98)', zIndex: 100, padding: '16px', overflowY: 'auto' }}>
                    <div style={{ maxWidth: '400px', margin: '0 auto', paddingTop: 'env(safe-area-inset-top)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                            <div>
                                <h2 style={{ fontSize: '1.4rem' }}>{selected.title}</h2>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                                    {new Date(selected.completedAt || selected.date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                                </p>
                            </div>
                            <button onClick={() => setSelected(null)} style={{
                                background: 'rgba(255,255,255,0.1)', color: 'white',
                                width: '36px', height: '36px', borderRadius: '50%',
                                fontSize: '1.5rem', border: 'none',
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>×</button>
                        </div>

                        <div className="glass-panel" style={{ padding: '0', overflow: 'hidden' }}>
                            {selected.exercises?.map((ex, i) => {
                                const exLogs = logs.filter(l => l.exerciseId === ex.id || l.exerciseName === ex.name);
                                const isCardio = ex.type === 'cardio' || ex.type === 'warmup';
                                const skipped = exLogs.length === 0;

                                return (
                                    <div key={i} style={{
                                        padding: '16px',
                                        borderBottom: i < selected.exercises.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                                        background: skipped ? 'rgba(255,50,50,0.05)' : 'transparent'
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                            <div style={{ fontWeight: '600', fontSize: '1rem', color: skipped ? 'var(--text-secondary)' : 'white' }}>{ex.name}</div>
                                            {skipped && <span style={{ fontSize: '0.75rem', color: 'var(--error)', fontWeight: 'bold' }}>SKIPPED</span>}
                                            {!skipped && isCardio && <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 'bold' }}>COMPLETED</span>}
                                        </div>

                                        {!skipped && !isCardio && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                {exLogs.map((l, j) => (
                                                    <div key={j} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                                        <span>Set {j + 1}</span>
                                                        <span style={{ color: 'white', fontFamily: 'monospace' }}>
                                                            {l.weight}lbs × {l.reps}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {!skipped && isCardio && exLogs[0] && exLogs[0].duration > 0 && (
                                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                                Time: {Math.floor(exLogs[0].duration / 60)}m {exLogs[0].duration % 60}s
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
