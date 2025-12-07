import { useState, useEffect } from 'react';
import { API_BASE } from '../config';

export default function WorkoutPlayer({ workout, onFinish, onBack }) {
    const savedState = JSON.parse(localStorage.getItem(`workout_${workout.id}`)) || {};

    const [currentIndex, setCurrentIndex] = useState(savedState.index || 0);
    const [activeSet, setActiveSet] = useState(savedState.set || 0);
    const [weight, setWeight] = useState(0);
    const [reps, setReps] = useState(0);
    const [timer, setTimer] = useState(0);
    const [isTimerRunning, setIsTimerRunning] = useState(false);
    const [completed, setCompleted] = useState(savedState.completed || []);
    const [editMode, setEditMode] = useState(false);
    const [hasLoggedAnything, setHasLoggedAnything] = useState(savedState.hasLogged || false);

    const exercise = workout.exercises[currentIndex];
    const isCardio = exercise?.type === 'cardio';
    const isWarmup = exercise?.type === 'warmup';
    const isTimed = exercise?.type === 'timed' || exercise?.target?.type === 'timed';
    const isStrength = !isCardio && !isWarmup && !isTimed;
    const sets = (isCardio || isWarmup) ? 1 : (exercise?.target?.sets || 3);
    const isDone = completed.includes(currentIndex);

    useEffect(() => {
        if (exercise) {
            setWeight(exercise.target?.weight || 15);
            setReps(exercise.target?.reps || 10);
            setTimer(0);
            setIsTimerRunning(false);
            setEditMode(false);
            if (!completed.includes(currentIndex)) setActiveSet(0);
        }
    }, [currentIndex]);

    useEffect(() => {
        localStorage.setItem(`workout_${workout.id}`, JSON.stringify({
            index: currentIndex, set: activeSet, completed, hasLogged: hasLoggedAnything, timestamp: Date.now()
        }));
    }, [currentIndex, activeSet, completed, hasLoggedAnything]);

    useEffect(() => {
        let iv;
        if (isTimerRunning) iv = setInterval(() => setTimer(t => t + 1), 1000);
        return () => clearInterval(iv);
    }, [isTimerRunning]);

    const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    const goNext = () => { if (currentIndex < workout.exercises.length - 1) setCurrentIndex(i => i + 1); };
    const goPrev = () => { if (currentIndex > 0) setCurrentIndex(i => i - 1); };

    const logSet = async () => {
        try {
            await fetch(`${API_BASE}/api/log`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    workoutId: workout.id, exerciseId: exercise.id || exercise.name,
                    exerciseName: exercise.name,
                    date: new Date().toISOString(), type: 'set_log',
                    weight: isStrength ? weight : 0, reps: isStrength ? reps : 0,
                    duration: (isTimed || isCardio || isWarmup) ? timer : 0,
                    setNumber: activeSet + 1, totalSets: sets,
                    exerciseIndex: currentIndex, setIndex: activeSet
                })
            });
        } catch { /* ignore */ }
        setHasLoggedAnything(true); // Mark that we've logged something
        if (activeSet < sets - 1) { setActiveSet(s => s + 1); setTimer(0); }
        else markDone();
    };

    const markDone = () => {
        if (!completed.includes(currentIndex)) setCompleted([...completed, currentIndex]);
        if (currentIndex < workout.exercises.length - 1) { setCurrentIndex(i => i + 1); setActiveSet(0); }
        else finish();
    };

    // Finish workout (can be partial completion)
    const finishWorkout = async (isPartial = false) => {
        localStorage.removeItem(`workout_${workout.id}`);
        await fetch(`${API_BASE}/api/workout/complete`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                workoutId: workout.id,
                isPartial,
                exercisesCompleted: completed.length,
                totalExercises: workout.exercises.length,
                date: workout.date,
                completedAt: new Date().toISOString()
            })
        });
        onFinish();
    };

    const finish = () => finishWorkout(false);

    const ex = exercise;
    const crd = ex?.type === 'cardio';
    const wrm = ex?.type === 'warmup';
    const tmd = ex?.type === 'timed' || ex?.target?.type === 'timed';
    const str = !crd && !wrm && !tmd;

    const btnStyle = {
        outline: 'none',
        WebkitTapHighlightColor: 'transparent',
        touchAction: 'manipulation'
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            display: 'flex', flexDirection: 'column',
            background: 'var(--bg-dark)',
            padding: '16px 16px 32px 16px',
            paddingBottom: 'calc(32px + env(safe-area-inset-bottom, 0px))',
            boxSizing: 'border-box'
        }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <button onClick={onBack} style={{ ...btnStyle, background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.9rem', border: 'none' }}>← Back</button>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{currentIndex + 1} of {workout.exercises.length}</span>
            </div>

            {/* Progress dots */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '16px' }}>
                {workout.exercises.map((_, i) => (
                    <div key={i} onClick={() => setCurrentIndex(i)} style={{
                        width: '10px', height: '10px', borderRadius: '50%', cursor: 'pointer',
                        background: completed.includes(i) ? 'var(--success)' : i === currentIndex ? 'var(--accent-primary)' : 'rgba(255,255,255,0.2)'
                    }} />
                ))}
            </div>

            {/* Scrollable content */}
            <div style={{ flex: 1, overflow: 'auto' }}>
                {/* Badges */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '12px' }}>
                    <span style={{
                        background: wrm ? 'var(--warning)' : crd ? 'var(--accent-secondary)' : tmd ? '#a855f7' : 'var(--accent-primary)',
                        color: '#fff', padding: '6px 16px', borderRadius: '16px', fontSize: '0.7rem', fontWeight: '600', textTransform: 'uppercase'
                    }}>
                        {wrm ? 'Warmup' : crd ? 'Cardio' : tmd ? 'Core' : 'Strength'}
                    </span>
                    {isDone && !editMode && (
                        <span onClick={() => setEditMode(true)} style={{
                            background: 'var(--success)', color: 'white',
                            padding: '6px 12px', borderRadius: '16px', fontSize: '0.7rem', fontWeight: '600', cursor: 'pointer'
                        }}>✓ Tap to edit</span>
                    )}
                </div>

                <h1 style={{ textAlign: 'center', fontSize: '1.4rem', marginBottom: '8px' }}>{ex?.name}</h1>
                <p style={{ color: 'var(--text-secondary)', textAlign: 'center', fontSize: '0.85rem', marginBottom: '12px' }}>{ex?.description}</p>

                {ex?.notes && (
                    <div style={{ background: 'rgba(56,189,248,0.1)', padding: '10px', borderRadius: '10px', marginBottom: '16px' }}>
                        <p style={{ color: 'var(--accent-primary)', fontSize: '0.8rem', margin: 0, textAlign: 'center' }}>💡 {ex.notes}</p>
                    </div>
                )}

                {!wrm && ex?.image && (
                    <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                        <img
                            src={ex.image.startsWith('http') ? ex.image : `${API_BASE}${ex.image}`}
                            alt={ex.name}
                            style={{ maxHeight: '120px', borderRadius: '12px' }}
                        />
                    </div>
                )}

                {/* Try to load generated image for strength exercises */}
                {!wrm && !ex?.image && (
                    <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                        <img
                            src={`${API_BASE}/images/${ex.name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')}.png`}
                            alt={ex.name}
                            style={{ maxHeight: '120px', borderRadius: '12px' }}
                            onError={(e) => { e.target.style.display = 'none'; }}
                        />
                    </div>
                )}

                {/* Timer exercises */}
                {(crd || wrm) && (
                    <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                        <div style={{ fontSize: '3rem', fontWeight: '700', fontFamily: 'monospace' }}>{fmt(timer)}</div>
                        <button onClick={() => setIsTimerRunning(!isTimerRunning)} style={{
                            ...btnStyle, background: isTimerRunning ? 'rgba(255,255,255,0.1)' : 'var(--accent-primary)',
                            color: '#fff', padding: '12px 32px', borderRadius: '24px', marginTop: '12px', fontSize: '1rem', border: 'none'
                        }}>
                            {isTimerRunning ? 'Pause' : 'Start Timer'}
                        </button>
                        <p style={{ color: 'var(--text-secondary)', marginTop: '12px', fontSize: '0.9rem' }}>Target: {ex?.target?.duration || 3} minutes</p>
                    </div>
                )}

                {tmd && (
                    <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                        <div style={{ fontSize: '3rem', fontWeight: '700', fontFamily: 'monospace' }}>{timer}s</div>
                        <button onClick={() => setIsTimerRunning(!isTimerRunning)} style={{
                            ...btnStyle, background: isTimerRunning ? 'rgba(255,255,255,0.1)' : '#a855f7',
                            color: '#fff', padding: '12px 32px', borderRadius: '24px', marginTop: '12px', fontSize: '1rem', border: 'none'
                        }}>
                            {isTimerRunning ? 'Stop' : 'Start Hold'}
                        </button>
                        <p style={{ color: 'var(--text-secondary)', marginTop: '12px', fontSize: '0.9rem' }}>Target: {ex?.target?.duration || 30}s hold</p>
                    </div>
                )}

                {/* Strength exercises - ALWAYS show weight and reps controls */}
                {str && (
                    <div style={{ marginBottom: '16px' }}>
                        {/* Target info */}
                        <div style={{ textAlign: 'center', marginBottom: '12px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            Target: {ex?.target?.sets || 3} sets × {ex?.target?.reps || 10} reps @ {ex?.target?.weight || 15} lbs
                        </div>

                        {/* Weight control - always visible for strength */}
                        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '16px', padding: '16px', marginBottom: '12px' }}>
                            <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textAlign: 'center', marginBottom: '12px', textTransform: 'uppercase' }}>
                                {(ex?.dumbbellCount === 2) ? 'Weight (each dumbbell)' : 'Weight'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px' }}>
                                <button onClick={() => setWeight(Math.max(5, weight - 5))} style={{
                                    ...btnStyle, width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'rgba(255,255,255,0.15)', color: 'white',
                                    border: 'none', fontSize: '1.5rem',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>−</button>
                                <span style={{ fontSize: '2rem', fontWeight: '700', minWidth: '80px', textAlign: 'center' }}>{weight} lbs</span>
                                <button onClick={() => setWeight(weight + 5)} style={{
                                    ...btnStyle, width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'rgba(255,255,255,0.15)', color: 'white',
                                    border: 'none', fontSize: '1.5rem',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>+</button>
                            </div>
                        </div>

                        {/* Reps control */}
                        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '16px', padding: '16px' }}>
                            <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textAlign: 'center', marginBottom: '12px', textTransform: 'uppercase' }}>Reps</div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '20px' }}>
                                <button onClick={() => setReps(Math.max(1, reps - 1))} style={{
                                    ...btnStyle, width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'rgba(255,255,255,0.15)', color: 'white',
                                    border: 'none', fontSize: '1.5rem',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>−</button>
                                <span style={{ fontSize: '2rem', fontWeight: '700', minWidth: '60px', textAlign: 'center' }}>{reps}</span>
                                <button onClick={() => setReps(reps + 1)} style={{
                                    ...btnStyle, width: '48px', height: '48px', borderRadius: '50%',
                                    background: 'rgba(255,255,255,0.15)', color: 'white',
                                    border: 'none', fontSize: '1.5rem',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>+</button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom buttons */}
            <div style={{ paddingTop: '12px', flexShrink: 0 }}>
                {/* Primary action: Log Set (or Done for cardio/warmup) */}
                {(!isDone || editMode) && (
                    <button onClick={logSet} style={{
                        ...btnStyle, width: '100%', padding: '16px',
                        background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                        color: '#fff', borderRadius: '16px', fontSize: '1.1rem', fontWeight: '600',
                        border: 'none', marginBottom: '12px'
                    }}>
                        {isDone ? 'Update' : (crd || wrm ? 'Done' : `Log Set ${activeSet + 1} of ${sets}`)}
                    </button>
                )}

                {/* Finish Workout - only on LAST exercise, after logging ANY set */}
                {currentIndex === workout.exercises.length - 1 && hasLoggedAnything && (
                    <button onClick={() => finishWorkout(completed.length < workout.exercises.length)} style={{
                        ...btnStyle, width: '100%', padding: '14px',
                        background: 'var(--success)',
                        color: '#fff', borderRadius: '12px', fontSize: '1rem', fontWeight: '600',
                        border: 'none', marginBottom: '12px'
                    }}>
                        ✓ Finish Workout
                    </button>
                )}

                <div style={{ display: 'flex', gap: '12px' }}>
                    <button onClick={goPrev} disabled={currentIndex === 0} style={{
                        ...btnStyle, flex: 1, padding: '14px',
                        background: currentIndex === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)',
                        color: currentIndex === 0 ? 'rgba(255,255,255,0.3)' : 'white',
                        borderRadius: '12px', border: 'none', fontSize: '1rem'
                    }}>← Previous</button>
                    <button onClick={goNext} disabled={currentIndex === workout.exercises.length - 1} style={{
                        ...btnStyle, flex: 1, padding: '14px',
                        background: currentIndex === workout.exercises.length - 1 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)',
                        color: currentIndex === workout.exercises.length - 1 ? 'rgba(255,255,255,0.3)' : 'white',
                        borderRadius: '12px', border: 'none', fontSize: '1rem'
                    }}>Next →</button>
                </div>
            </div>
        </div>
    );
}

