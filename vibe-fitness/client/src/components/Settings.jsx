import { useState, useEffect } from 'react';
import { API_BASE } from '../config';

export default function Settings() {
    const [goal, setGoal] = useState('');
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        // Load saved goal from localStorage
        const savedGoal = localStorage.getItem('userGoal');
        if (savedGoal) setGoal(savedGoal);
    }, []);

    const handleSave = async () => {
        localStorage.setItem('userGoal', goal);
        // Also save to server
        try {
            await fetch(`${API_BASE}/api/user-profile`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ goal })
            });
        } catch (e) { }
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    const goals = [
        { id: 'lose_weight', label: '🔥 Lose Weight', desc: 'Higher cardio ratio, calorie burn focus' },
        { id: 'build_muscle', label: '💪 Build Muscle', desc: 'Progressive overload, strength focus' },
        { id: 'maintain', label: '⚖️ Maintain Fitness', desc: 'Balanced mix of strength & cardio' },
        { id: 'improve_endurance', label: '🏃 Improve Endurance', desc: 'Zone 2 cardio, stamina building' }
    ];

    return (
        <div className="animate-fade-in" style={{ padding: '16px' }}>
            <h1 style={{ fontSize: '1.35rem', marginBottom: '20px' }}>Settings</h1>

            <div className="glass-panel" style={{ padding: '16px', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '1rem', marginBottom: '12px' }}>🎯 Your Fitness Goal</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '16px' }}>
                    The AI will personalize workouts based on your goal
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {goals.map(g => (
                        <div
                            key={g.id}
                            onClick={() => setGoal(g.id)}
                            style={{
                                padding: '14px',
                                borderRadius: '12px',
                                background: goal === g.id ? 'rgba(56,189,248,0.2)' : 'rgba(255,255,255,0.05)',
                                border: goal === g.id ? '2px solid var(--accent-primary)' : '2px solid transparent',
                                cursor: 'pointer'
                            }}
                        >
                            <div style={{ fontWeight: '600', fontSize: '0.95rem' }}>{g.label}</div>
                            <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '4px' }}>{g.desc}</div>
                        </div>
                    ))}
                </div>

                <button
                    onClick={handleSave}
                    style={{
                        width: '100%',
                        marginTop: '16px',
                        padding: '14px',
                        background: saved ? 'var(--success)' : 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                        color: 'white',
                        borderRadius: '12px',
                        border: 'none',
                        fontSize: '1rem',
                        fontWeight: '600'
                    }}
                >
                    {saved ? '✓ Saved!' : 'Save Goal'}
                </button>
            </div>

            <div className="glass-panel" style={{ padding: '16px' }}>
                <h2 style={{ fontSize: '1rem', marginBottom: '8px' }}>📊 About</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.5 }}>
                    Vibe Fitness uses AI to generate personalized workouts based on your history, performance, and goals.
                </p>
                <div style={{ marginTop: '12px', padding: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Version</div>
                    <div style={{ fontSize: '0.85rem' }}>1.0.0 • GPT-5-nano</div>
                </div>
            </div>
        </div>
    );
}
