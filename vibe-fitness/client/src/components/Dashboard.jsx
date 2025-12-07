import { useState, useEffect } from 'react';
import { API_BASE } from '../config';

// Get local date string (not UTC)
const getLocalDateStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function Dashboard({ onStartWorkout }) {
    // Try to load cached data first
    const cached = JSON.parse(localStorage.getItem('vibe_dashboard_cache') || 'null');

    const [workout, setWorkout] = useState(cached?.workout || null);
    const [weekPlan, setWeekPlan] = useState(cached?.weekPlan || null);
    const [loading, setLoading] = useState(!cached); // Only loading if no cache
    const [showWeek, setShowWeek] = useState(false);
    const [aiMessage, setAiMessage] = useState(cached?.aiMessage || null);

    const fetchData = async () => {
        try {
            const planRes = await fetch(`${API_BASE}/api/weekly-plan`);
            const planData = await planRes.json();
            setWeekPlan(planData);

            const todayRes = await fetch(`${API_BASE}/api/today`);
            const todayData = await todayRes.json();
            if (!todayData.error) setWorkout(todayData);

            // Fetch AI check-in message 
            const aiRes = await fetch(`${API_BASE}/api/ai-checkin`);
            const aiData = await aiRes.json();
            if (aiData.message) setAiMessage(aiData.message);

            // Cache the data
            localStorage.setItem('vibe_dashboard_cache', JSON.stringify({
                workout: todayData.error ? null : todayData,
                weekPlan: planData,
                aiMessage: aiData.message,
                cachedAt: Date.now()
            }));
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    useEffect(() => { fetchData(); }, []);

    const handleSkipDay = async () => {
        await fetch(`${API_BASE}/api/skip-day`, { method: 'POST' });
        localStorage.removeItem('vibe_dashboard_cache');
        fetchData();
    };

    const handleUndoSkip = async () => {
        await fetch(`${API_BASE}/api/undo-skip`, { method: 'POST' });
        localStorage.removeItem('vibe_dashboard_cache');
        fetchData();
    };

    const isComplete = workout?.status === 'completed';
    const isRest = workout?.type === 'rest';
    const isSkipped = workout?.status === 'skipped';
    const today = getLocalDateStr();

    const getExerciseSummary = (day) => {
        if (!day?.exercises || day.exercises.length === 0) return 'Rest & Recovery';
        const strength = day.exercises.filter(e => e.type === 'strength').map(e => e.name);
        if (strength.length > 0) return strength.slice(0, 2).join(', ') + (strength.length > 2 ? '...' : '');
        return day.exercises.slice(0, 2).map(e => e.name).join(', ');
    };

    if (loading) {
        return (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <div style={{ fontSize: '1.5rem', marginBottom: '8px' }}>🤖</div>
                <div>Creating your plan...</div>
            </div>
        );
    }

    const todayPlan = weekPlan?.days?.find(d => d.date === today);
    const tomorrowPlan = weekPlan?.days?.find(d => d.date > today);

    return (
        <div className="animate-fade-in" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <header style={{ marginBottom: '10px' }}>
                <h1 style={{ fontSize: '2.2rem', fontWeight: '800', lineHeight: '1.1' }}>
                    {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                </h1>
            </header>

            {/* AI Check-in Message */}
            {aiMessage && (
                <div style={{
                    background: 'linear-gradient(135deg, rgba(255, 75, 75, 0.1), rgba(255, 144, 0, 0.1))',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    borderLeft: '3px solid var(--accent-primary)',
                    marginBottom: '8px'
                }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: '1.4', color: 'var(--text-primary)' }}>
                        {aiMessage}
                    </p>
                </div>
            )}

            {/* Main Workout Card (Hero) */}
            <div
                className="card-base"
                onClick={() => !isRest && !isSkipped && workout && onStartWorkout(workout)}
                style={{
                    padding: '24px',
                    position: 'relative',
                    border: '1px solid rgba(255,255,255,0.05)',
                    cursor: isRest || isSkipped ? 'default' : 'pointer',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                    overflow: 'hidden'
                }}
            >
                {/* Hero Gradient Glow */}
                {!isComplete && !isRest && !isSkipped && (
                    <div style={{
                        position: 'absolute', top: 0, left: 0, right: 0, height: '4px',
                        background: 'var(--accent-gradient)'
                    }} />
                )}

                {isComplete ? (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: 'var(--success)', fontSize: '1.1rem' }}>✓</span>
                            <h2 style={{ fontSize: '1rem', margin: 0 }}>{workout?.title}</h2>
                        </div>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '6px 0 0' }}>
                            Completed • {getExerciseSummary(todayPlan)}
                        </p>
                    </>
                ) : isSkipped ? (
                    <>
                        <h2 style={{ fontSize: '1rem', margin: 0, opacity: 0.7 }}>Day Skipped</h2>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '6px' }}>
                            Was: {workout?.title || 'Workout'}
                        </p>
                        <button onClick={(e) => { e.stopPropagation(); handleUndoSkip(); }} style={{
                            marginTop: '10px', background: 'var(--accent-primary)', color: 'white',
                            padding: '10px 16px', borderRadius: '8px', border: 'none', fontSize: '0.85rem', width: '100%'
                        }}>
                            Workout Anyway →
                        </button>
                    </>
                ) : isRest ? (
                    <>
                        <h2 style={{ fontSize: '1rem', margin: 0 }}>🧘 Rest Day</h2>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '6px' }}>
                            Optional: Light stretching or walk
                        </p>
                        <button onClick={(e) => { e.stopPropagation(); handleUndoSkip(); }} style={{
                            marginTop: '10px', background: 'rgba(255,255,255,0.1)', color: 'var(--text-secondary)',
                            padding: '10px 16px', borderRadius: '8px', border: 'none', fontSize: '0.85rem', width: '100%'
                        }}>
                            Do Light Workout Instead
                        </button>
                    </>
                ) : (
                    <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <h2 style={{ fontSize: '1.05rem', margin: 0 }}>{workout?.title || 'Workout'}</h2>
                            <span style={{ background: 'rgba(168,85,247,0.2)', color: '#a855f7', padding: '2px 6px', borderRadius: '6px', fontSize: '0.55rem', fontWeight: '600' }}>AI</span>
                        </div>
                        <p style={{ color: 'var(--accent-primary)', fontSize: '0.85rem', marginBottom: '4px' }}>
                            {getExerciseSummary(todayPlan)}
                        </p>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '12px', opacity: 0.8 }}>
                            {workout?.exercises?.length || 0} exercises • ~{
                                // Calculate accurate duration: warmup + strength (2min/set) + cardio + core
                                Math.round((workout?.exercises || []).reduce((total, ex) => {
                                    if (ex.type === 'warmup') return total + (ex.target?.duration || 3);
                                    if (ex.type === 'cardio') return total + (ex.target?.duration || 20);
                                    if (ex.type === 'timed') return total + Math.ceil((ex.target?.duration || 30) * (ex.target?.sets || 3) / 60) + 1;
                                    // Strength: ~2 min per set (including rest)
                                    return total + (ex.target?.sets || 3) * 2;
                                }, 0)) || 30
                            } min
                        </p>
                        <div className="btn-primary" style={{
                            marginTop: '16px', textAlign: 'center', fontSize: '1rem'
                        }}>
                            Start Workout →
                        </div>
                    </>
                )}
            </div>

            {/* Skip Button */}
            {!isComplete && !isRest && !isSkipped && (
                <button onClick={handleSkipDay} style={{
                    background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.8rem',
                    padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px',
                    width: '100%'
                }}>
                    Skip Today (Rest Instead)
                </button>
            )}

            {/* Week Overview */}
            {weekPlan?.days && (
                <div className="card-base" style={{ padding: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            Your Plan
                        </span>
                        <button onClick={() => setShowWeek(!showWeek)} style={{
                            background: 'rgba(255,255,255,0.1)', color: 'var(--text-secondary)', fontSize: '0.65rem',
                            padding: '4px 8px', borderRadius: '6px', border: 'none'
                        }}>
                            {showWeek ? 'Collapse' : 'See Week'}
                        </button>
                    </div>

                    {/* Today & Tomorrow Quick View */}
                    {!showWeek && (
                        <div style={{ display: 'flex', gap: '10px' }}>
                            {todayPlan && (
                                <div style={{ flex: 1, padding: '10px', background: 'rgba(56,189,248,0.1)', borderRadius: '8px', borderLeft: '3px solid var(--accent-primary)' }}>
                                    <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>TODAY</div>
                                    <div style={{ fontSize: '0.85rem', fontWeight: '600' }}>{todayPlan.title}</div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--accent-primary)', marginTop: '4px' }}>{getExerciseSummary(todayPlan)}</div>
                                </div>
                            )}
                            {tomorrowPlan && (
                                <div style={{ flex: 1, padding: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                                    <div style={{ fontSize: '0.6rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>TOMORROW</div>
                                    <div style={{ fontSize: '0.85rem', fontWeight: '600' }}>{tomorrowPlan.title}</div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '4px' }}>{getExerciseSummary(tomorrowPlan)}</div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Full Week View */}
                    {showWeek && (
                        <div>
                            {weekPlan.days.map((day, i) => {
                                const isToday = day.date === today;
                                const isPast = day.date < today;
                                const dayLabel = new Date(day.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

                                return (
                                    <div key={i} style={{
                                        padding: '10px 0',
                                        borderBottom: i < weekPlan.days.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                                        opacity: day.status === 'skipped' ? 0.5 : isPast && day.status !== 'completed' ? 0.6 : 1
                                    }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                                                    <span style={{ fontSize: '0.75rem', fontWeight: isToday ? '600' : '400', color: isToday ? 'var(--accent-primary)' : 'inherit' }}>
                                                        {dayLabel}
                                                    </span>
                                                    {isToday && <span style={{ fontSize: '0.6rem', background: 'var(--accent-primary)', color: 'white', padding: '1px 6px', borderRadius: '4px' }}>TODAY</span>}
                                                </div>
                                                <div style={{ fontSize: '0.85rem', fontWeight: '500', marginBottom: '2px' }}>{day.title}</div>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                                    {day.type === 'rest' ? '🧘 Rest & Recovery' : getExerciseSummary(day)}
                                                </div>
                                            </div>
                                            <div style={{ fontSize: '0.8rem', marginLeft: '8px' }}>
                                                {day.status === 'completed' && <span style={{ color: 'var(--success)' }}>✓</span>}
                                                {day.status === 'skipped' && <span style={{ color: '#f59e0b' }}>—</span>}
                                                {day.status === 'pending' && !isPast && <span style={{ color: 'var(--text-secondary)' }}>○</span>}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
