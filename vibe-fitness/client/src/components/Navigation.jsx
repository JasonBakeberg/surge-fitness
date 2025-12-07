import { useState } from 'react';

export default function Navigation({ activeTab, onTabChange }) {
    const getButtonStyle = (isActive) => ({
        background: isActive ? 'var(--accent-gradient)' : 'transparent',
        WebkitBackgroundClip: isActive ? 'text' : 'border-box',
        WebkitTextFillColor: isActive ? 'transparent' : 'var(--text-secondary)',
        color: isActive ? 'transparent' : 'var(--text-secondary)', // Fallback
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        fontSize: '0.8rem',
        fontWeight: isActive ? '600' : '500',
        transition: 'all 0.2s'
    });

    return (
        <div className="glass-panel" style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'auto',
            minWidth: '320px',
            display: 'flex',
            justifyContent: 'space-between',
            padding: '12px 32px',
            borderRadius: '100px', // Pill shape
            zIndex: 100,
            background: 'rgba(20, 20, 22, 0.9)',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
        }}>
            <button onClick={() => onTabChange('dashboard')} style={getButtonStyle(activeTab === 'dashboard')}>
                <span style={{ fontSize: '1.4rem', lineHeight: 1 }}>🏠</span>
                <span>Today</span>
            </button>

            <button onClick={() => onTabChange('progress')} style={getButtonStyle(activeTab === 'progress')}>
                <span style={{ fontSize: '1.4rem', lineHeight: 1 }}>📈</span>
                <span>Progress</span>
            </button>

            <button onClick={() => onTabChange('settings')} style={getButtonStyle(activeTab === 'settings')}>
                <span style={{ fontSize: '1.4rem', lineHeight: 1 }}>⚙️</span>
                <span>Settings</span>
            </button>
        </div>
    );
}
