import { JSONFilePreset } from 'lowdb/node';

// Initialize the database with default data
const defaultData = {
    users: [
        {
            id: 1,
            name: 'User',
            current_weight: 0,
            goal_weight: 0,
            settings: {
                equipment_profile: 'apartment',
                goal_type: 'weight_loss'
            }
        }
    ],
    exercises: [],
    workouts: [],
    logs: [],
    weeklyPlan: null,
    userProfile: { goal: 'maintain' },
    workoutProgress: {} // Tracks current exercise/set for resume
};

export const db = await JSONFilePreset('db.json', defaultData);

export async function seedExercises() {
    await db.read();
    if (db.data.exercises.length === 0) {
        console.log('Seeding exercise library...');

        // dumbbellCount: 1 = single dumbbell, 2 = pair of dumbbells
        const initialExercises = [
            // Cardio
            { id: 'ex_1', name: 'Treadmill Run', type: 'cardio', muscle_group: 'cardio', equipment: 'treadmill', description: 'Steady state running.', image: null, dumbbellCount: 0 },
            { id: 'ex_2', name: 'Elliptical', type: 'cardio', muscle_group: 'cardio', equipment: 'elliptical', description: 'Low impact cardio.', image: null, dumbbellCount: 0 },

            // Strength - Single Dumbbell
            { id: 'ex_3', name: 'Goblet Squat', type: 'strength', muscle_group: 'legs', equipment: 'dumbbells', description: 'Hold one dumbbell at chest height, squat deep.', image: '/assets/ex_goblet.png', dumbbellCount: 1 },

            // Strength - Two Dumbbells
            { id: 'ex_4', name: 'Dumbbell Lunge', type: 'strength', muscle_group: 'legs', equipment: 'dumbbells', description: 'Hold a dumbbell in each hand, step forward and lower.', image: '/assets/ex_lunge.png', dumbbellCount: 2 },
            { id: 'ex_5', name: 'Dumbbell RDL', type: 'strength', muscle_group: 'legs', equipment: 'dumbbells', description: 'Hold dumbbells in front of thighs, hinge at hips.', image: '/assets/ex_rdl.png', dumbbellCount: 2 },
            { id: 'ex_6', name: 'Dumbbell Chest Press', type: 'strength', muscle_group: 'chest', equipment: 'dumbbells', description: 'Lie on bench, press dumbbells up from chest.', image: '/assets/ex_bench.png', dumbbellCount: 2 },
            { id: 'ex_7', name: 'Dumbbell Shoulder Press', type: 'strength', muscle_group: 'shoulders', equipment: 'dumbbells', description: 'Press dumbbells overhead from shoulder height.', image: '/assets/ex_press.png', dumbbellCount: 2 },
            { id: 'ex_8', name: 'Dumbbell Lateral Raise', type: 'strength', muscle_group: 'shoulders', equipment: 'dumbbells', description: 'Raise arms to sides until parallel with ground.', image: '/assets/ex_raise.png', dumbbellCount: 2 },
            { id: 'ex_9', name: 'Dumbbell Row', type: 'strength', muscle_group: 'back', equipment: 'dumbbells', description: 'One arm at a time, row dumbbell to hip.', image: '/assets/ex_row.png', dumbbellCount: 1 },
            { id: 'ex_10', name: 'Bicep Curl', type: 'strength', muscle_group: 'arms', equipment: 'dumbbells', description: 'Curl dumbbells toward shoulders.', image: '/assets/ex_curl.png', dumbbellCount: 2 },

            // Core - Timed hold (not rep-based)
            { id: 'ex_11', name: 'Plank', type: 'timed', muscle_group: 'core', equipment: 'bodyweight', description: 'Hold pushup position on elbows. Keep core tight.', image: '/assets/ex_plank.png', dumbbellCount: 0 },
        ];

        db.data.exercises = initialExercises;
        await db.write();
        console.log(`Seeded ${initialExercises.length} exercises.`);
    }
}
