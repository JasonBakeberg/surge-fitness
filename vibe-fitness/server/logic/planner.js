import { db } from '../db.js';

export async function getOrGenerateWorkout(dateString) {
    await db.read();
    let workout = db.data.workouts.find(w => w.date === dateString);
    if (workout) return workout;

    console.log(`Generating workout for ${dateString}...`);

    const history = db.data.workouts
        .filter(w => w.status === 'completed')
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    const lastWorkout = history[0];
    let targetType = 'strength';
    if (lastWorkout && lastWorkout.type === 'strength') targetType = 'cardio';

    const exercises = [];
    let title = '';
    let description = '';

    // --- WARMUP ---
    if (targetType === 'strength') {
        exercises.push({
            id: 'warmup_cardio',
            name: 'Treadmill Warmup',
            type: 'warmup',
            description: 'Walk at 3.0 mph @ 2% incline for 5 minutes.',
            target: { type: 'duration', value: 5 },
            dumbbellCount: 0
        });
        exercises.push({
            id: 'warmup_mobility',
            name: 'Dynamic Stretching',
            type: 'warmup',
            description: 'Arm circles, leg swings, torso twists.',
            target: { type: 'duration', value: 3 },
            dumbbellCount: 0
        });
    } else {
        exercises.push({
            id: 'warmup_walk',
            name: 'Walking Warmup',
            type: 'warmup',
            description: 'Start at 2.5 mph, increase 0.5 mph each minute.',
            target: { type: 'duration', value: 5 },
            dumbbellCount: 0
        });
    }

    // --- MAIN WORKOUT ---
    if (targetType === 'cardio') {
        title = 'Cardio Session';
        description = 'Zone 2 aerobic conditioning.';

        const cardioOpts = db.data.exercises.filter(e => e.type === 'cardio');
        const selected = cardioOpts[Math.floor(Math.random() * cardioOpts.length)];

        exercises.push({
            ...selected,
            target: { type: 'duration', value: 30 },
            notes: 'Keep heart rate at conversational pace. You should be able to talk.'
        });
    } else {
        title = 'Strength Training';
        description = 'Full body with progressive overload.';

        // Get one exercise from each major muscle group
        const groups = ['legs', 'chest', 'back', 'shoulders'];

        for (const group of groups) {
            const pool = db.data.exercises.filter(e => e.muscle_group === group && e.type === 'strength');
            if (pool.length === 0) continue;

            const ex = pool[Math.floor(Math.random() * pool.length)];

            // Check history for this exercise
            const logs = db.data.logs
                .filter(l => l.type === 'set_log' && l.exerciseId === ex.id)
                .sort((a, b) => new Date(b.date) - new Date(a.date));

            let targetWeight = 15;
            let targetReps = 10;
            let notes = 'First time - find a challenging but manageable weight.';

            if (logs.length > 0) {
                const lastWeight = logs[0].weight;
                const lastReps = logs[0].reps;

                if (lastReps >= 12) {
                    targetWeight = lastWeight + 5;
                    targetReps = 8;
                    notes = `Weight increase! Moving from ${lastWeight} to ${targetWeight} lbs.`;
                } else {
                    targetWeight = lastWeight;
                    targetReps = Math.min(12, lastReps + 1);
                    notes = `Same weight. Beat last session's ${lastReps} reps.`;
                }
            }

            exercises.push({
                ...ex,
                target: { type: 'reps', sets: 3, reps: targetReps, weight: targetWeight },
                notes
            });
        }

        // Add core exercise (timed)
        const coreExercises = db.data.exercises.filter(e => e.muscle_group === 'core');
        if (coreExercises.length > 0) {
            const coreEx = coreExercises[0];

            // Check history for duration
            const coreLogs = db.data.logs
                .filter(l => l.exerciseId === coreEx.id)
                .sort((a, b) => new Date(b.date) - new Date(a.date));

            let targetDuration = 30; // 30 seconds default
            let notes = 'Hold as long as you can with good form.';

            if (coreLogs.length > 0 && coreLogs[0].duration) {
                const lastDuration = coreLogs[0].duration;
                targetDuration = Math.min(120, lastDuration + 5); // Add 5 seconds, max 2 mins
                notes = `Beat last time: ${lastDuration} seconds.`;
            }

            exercises.push({
                ...coreEx,
                target: { type: 'timed', sets: 2, duration: targetDuration },
                notes
            });
        }
    }

    const newWorkout = {
        id: `wk_${Date.now()}`,
        date: dateString,
        type: targetType,
        title,
        description,
        status: 'planned',
        exercises
    };

    db.data.workouts.push(newWorkout);
    await db.write();
    return newWorkout;
}
