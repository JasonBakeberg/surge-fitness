import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { db, seedExercises } from './db.js';
import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use('/images', express.static('generated_images'));

if (!fs.existsSync('generated_images')) fs.mkdirSync('generated_images');

const openai = new OpenAI();
await seedExercises();

// ===== UTILITY FUNCTIONS =====

function getDateStr(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    // Use local timezone, not UTC
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

async function callAI(prompt, maxTokens = 1000) {
    if (!process.env.OPENAI_API_KEY) { console.log('No API key'); return null; }
    try {
        const response = await openai.responses.create({
            model: 'gpt-5-mini',
            input: [
                { role: 'system', content: 'You are an expert certified personal trainer. Always return valid JSON.' },
                { role: 'user', content: prompt }
            ],
            max_output_tokens: maxTokens
        });
        return response.output_text;
    } catch (e) {
        console.error('AI error:', e.message);
        return null;
    }
}

async function generateExerciseImage(exerciseName) {
    if (!process.env.OPENAI_API_KEY) return null;
    const filename = exerciseName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') + '.png';
    const filepath = path.join('generated_images', filename);
    if (fs.existsSync(filepath)) return `/images/${filename}`;

    console.log('Generating image for:', exerciseName);
    try {
        const response = await openai.responses.create({
            model: 'gpt-4.1-mini',
            input: `Generate a simple fitness diagram showing a person doing ${exerciseName} exercise with proper form, minimalist line art, white background`,
            tools: [{ type: 'image_generation' }]
        });
        const imageOutput = response.output?.find(o => o.type === 'image_generation_call');
        if (imageOutput?.result) {
            fs.writeFileSync(filepath, Buffer.from(imageOutput.result, 'base64'));
            console.log('Image saved:', filename);
            return `/images/${filename}`;
        }
    } catch (e) { console.error('Image error:', e.message); }
    return null;
}

// ===== PERFORMANCE ANALYSIS FOR AI =====

function analyzePerformance(logs) {
    const setLogs = logs.filter(l => l.type === 'set_log');
    const completions = logs.filter(l => l.type === 'workout_complete');

    const byExercise = {};
    for (const log of setLogs) {
        const name = log.exerciseName || 'Unknown';
        if (!byExercise[name]) byExercise[name] = [];
        byExercise[name].push(log);
    }

    const exerciseStats = {};
    for (const [name, exLogs] of Object.entries(byExercise)) {
        const weights = exLogs.filter(l => l.weight > 0).map(l => l.weight);
        const reps = exLogs.filter(l => l.reps > 0).map(l => l.reps);
        exerciseStats[name] = {
            count: exLogs.length,
            maxWeight: weights.length > 0 ? Math.max(...weights) : 0,
            avgWeight: weights.length > 0 ? Math.round(weights.reduce((a, b) => a + b, 0) / weights.length) : 0,
            avgReps: reps.length > 0 ? Math.round(reps.reduce((a, b) => a + b, 0) / reps.length) : 0
        };
    }

    const allWeights = setLogs.filter(l => l.weight > 0).map(l => l.weight);
    const avgWeight = allWeights.length > 0 ? Math.round(allWeights.reduce((a, b) => a + b, 0) / allWeights.length) : 15;

    return {
        exerciseStats,
        avgWeight,
        totalWorkouts: completions.length,
        partialWorkouts: completions.filter(l => l.isPartial).length
    };
}

// ===== WEEKLY PLAN GENERATION =====

async function generateWeeklyPlan(goal, exercises, recentLogs) {
    const dates = [];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i);
        // Use local timezone, not UTC
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        dates.push({ date: `${year}-${month}-${day}`, day: dayNames[d.getDay()] });
    }

    const perf = analyzePerformance(recentLogs);
    const avgWeight = perf.avgWeight;
    const isNewUser = perf.totalWorkouts < 3;

    // Build performance context
    let perfContext = isNewUser
        ? 'NEW USER: Start conservative with lighter weights.'
        : `EXPERIENCED USER (${perf.totalWorkouts} workouts): ` +
        Object.entries(perf.exerciseStats).slice(0, 5)
            .map(([name, s]) => `${name} max ${s.maxWeight}lbs`).join(', ');

    // Detect recent muscle groups (for recovery)
    const recentMuscles = [];
    const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
    recentLogs.filter(l => new Date(l.date) > threeDaysAgo && l.type === 'set_log')
        .forEach(l => {
            const n = (l.exerciseName || '').toLowerCase();
            if (n.includes('squat') || n.includes('lunge') || n.includes('rdl')) recentMuscles.push('legs');
            if (n.includes('chest') || n.includes('press')) recentMuscles.push('chest');
            if (n.includes('row')) recentMuscles.push('back');
        });

    const prompt = `Create a 7-day workout plan for GOAL: ${(goal || 'maintain').toUpperCase()}.

USER INFO:
- Has dumbbells (5-50lbs), treadmill, elliptical
- ${isNewUser ? 'Beginner - use lighter weights (15lbs)' : `Experienced - avg weight ${avgWeight}lbs`}

EXERCISES AVAILABLE:
- Warmup: Jumping Jacks
- Cardio: Treadmill Run, Elliptical  
- Legs: Goblet Squat, Dumbbell Lunge, Dumbbell RDL
- Push: Dumbbell Chest Press, Dumbbell Shoulder Press, Dumbbell Lateral Raise
- Pull: Dumbbell Row, Bicep Curl
- Core: Plank

RULES FOR ${goal === 'build_muscle' ? 'MUSCLE BUILDING' : goal === 'lose_weight' ? 'FAT LOSS' : 'FITNESS'}:
${goal === 'build_muscle' ? `- Push day, Pull day, Leg day split
- 4-5 strength exercises per workout
- Progressive overload: increase weight gradually
- 1-2 rest days per week` : goal === 'lose_weight' ? `- More cardio (4-5 days)
- Strength 2-3 days to preserve muscle
- Active recovery instead of full rest` : `- 3 strength, 2 cardio, 1-2 rest days
- Full body coverage`}
- NEVER same muscle group 2 days in a row
- Each workout 30-45 minutes

DATES: ${dates.map(d => d.date).join(', ')}

Return ONLY a JSON array. Example format:
[
  {"date":"${dates[0].date}","title":"Push Day","type":"strength","purpose":"Chest and shoulders","exercises":[
    {"name":"Jumping Jacks","type":"warmup","duration_minutes":3},
    {"name":"Dumbbell Chest Press","type":"strength","sets":4,"reps":10,"weight":${avgWeight}},
    {"name":"Dumbbell Shoulder Press","type":"strength","sets":3,"reps":10,"weight":${avgWeight}},
    {"name":"Plank","type":"timed","duration_seconds":45,"sets":3}
  ]},
  {"date":"${dates[1].date}","title":"Leg Day","type":"strength","purpose":"Build leg strength","exercises":[
    {"name":"Jumping Jacks","type":"warmup","duration_minutes":3},
    {"name":"Goblet Squat","type":"strength","sets":4,"reps":10,"weight":${avgWeight}},
    {"name":"Dumbbell Lunge","type":"strength","sets":3,"reps":12,"weight":${avgWeight - 5}},
    {"name":"Dumbbell RDL","type":"strength","sets":3,"reps":10,"weight":${avgWeight}}
  ]},
  {"date":"${dates[2].date}","title":"Rest Day","type":"rest","purpose":"Recovery","exercises":[]}
]

Generate all 7 days with DIFFERENT exercises each day. Only return JSON, no explanation.`;

    const response = await callAI(prompt, 8000);
    if (!response) {
        console.log('AI returned null response');
        return null;
    }

    console.log('AI raw response length:', response.length);
    console.log('AI response first 500 chars:', response.substring(0, 500));

    try {
        const match = response.match(/\[[\s\S]*\]/);
        if (!match) {
            console.log('No JSON array found in response');
            console.log('Full response:', response);
            return null;
        }

        console.log('Matched JSON length:', match[0].length);

        // Try to repair truncated JSON
        let jsonStr = match[0];

        // Count brackets to check if JSON is complete
        const openBrackets = (jsonStr.match(/\[/g) || []).length;
        const closeBrackets = (jsonStr.match(/\]/g) || []).length;
        const openBraces = (jsonStr.match(/\{/g) || []).length;
        const closeBraces = (jsonStr.match(/\}/g) || []).length;

        // If truncated, try to repair by closing brackets
        if (openBrackets > closeBrackets || openBraces > closeBraces) {
            console.log('JSON appears truncated, attempting repair...');
            // Find the last complete object (ends with }] or },)
            const lastCompleteIdx = jsonStr.lastIndexOf('}]');
            if (lastCompleteIdx > 0) {
                jsonStr = jsonStr.substring(0, lastCompleteIdx + 2) + ']';
                console.log('Repaired JSON by truncating to last complete day');
            } else {
                // Try another approach - find last complete day ending with },
                const lastDayEnd = jsonStr.lastIndexOf('},');
                if (lastDayEnd > 0) {
                    jsonStr = jsonStr.substring(0, lastDayEnd + 1) + ']';
                    console.log('Repaired JSON by truncating at last complete day boundary');
                }
            }
        }

        // Try to parse, with better error handling
        let days;
        try {
            days = JSON.parse(jsonStr);
        } catch (parseErr) {
            console.log('JSON parse failed:', parseErr.message);
            console.log('Problematic JSON (first 1000):', jsonStr.substring(0, 1000));
            console.log('Problematic JSON (last 500):', jsonStr.substring(Math.max(0, jsonStr.length - 500)));
            return null;
        }

        console.log('AI generated', days.length, 'days successfully!');

        return days.map(d => ({
            date: d.date,
            title: d.title || 'Workout',
            type: d.type || 'strength',
            purpose: (d.purpose || '').slice(0, 50),
            status: 'pending',
            exercises: (d.exercises || []).map(ex => sanitizeExercise(ex, avgWeight))
        }));
    } catch (e) {
        console.error('Parse error:', e.message);
        return null;
    }
}

function sanitizeExercise(ex, avgWeight) {
    const name = ex.name || 'Exercise';
    const type = ex.type || 'strength';

    if (type === 'warmup') {
        return { name, type: 'warmup', target: { duration: Math.min(ex.duration_minutes || 3, 5) } };
    }
    if (type === 'cardio') {
        return { name, type: 'cardio', target: { duration: Math.min(Math.max(ex.duration_minutes || 20, 10), 30) } };
    }
    if (type === 'timed') {
        return { name, type: 'timed', target: { duration: Math.min(Math.max(ex.duration_seconds || 30, 15), 90), sets: Math.min(ex.sets || 3, 5) } };
    }
    return {
        name,
        type: 'strength',
        target: {
            sets: Math.min(ex.sets || 3, 5),
            reps: Math.min(Math.max(ex.reps || 10, 5), 20),
            weight: Math.min(Math.max(ex.weight || ex.weight_lbs || avgWeight, 5), 150)
        }
    };
}

// ===== API ENDPOINTS =====

let isGeneratingPlan = false; // Lock to prevent concurrent generation

app.get('/api/status', (req, res) => {
    res.json({ status: 'online', ai: !!process.env.OPENAI_API_KEY });
});

app.get('/api/weekly-plan', async (req, res) => {
    try {
        await db.read();
        const today = getDateStr();
        let plan = db.data.weeklyPlan;

        // Only regenerate if: no plan, or all days are in the past
        const needsNewPlan = !plan || !plan.days || plan.days.length === 0 ||
            plan.days.every(d => d.date < today);

        if (needsNewPlan && !isGeneratingPlan) {
            isGeneratingPlan = true;
            console.log('Generating new weekly plan...');
            const goal = db.data.userProfile?.goal || 'maintain';
            const recentLogs = db.data.logs || [];

            const days = await generateWeeklyPlan(goal, db.data.exercises, recentLogs);

            if (days && days.length > 0) {
                // Pre-generate today's AI message
                const todayPlan = days[0];
                const tomorrowPlan = days[1];
                const aiMessage = todayPlan
                    ? `Today: ${todayPlan.title} - ${todayPlan.exercises?.length || 0} exercises targeting ${todayPlan.purpose || 'your goals'}.${tomorrowPlan ? ` Tomorrow: ${tomorrowPlan.title}.` : ''} Stay consistent!`
                    : 'Rest day - recovery is just as important as training.';

                plan = {
                    generatedAt: new Date().toISOString(),
                    goal,
                    days,
                    dailyMessage: aiMessage,
                    messageDate: today
                };
                db.data.weeklyPlan = plan;
                await db.write();
                console.log('Plan saved:', days.length, 'days');


            } else {
                // Smart 7-day fallback plan with varied exercises
                const fallbackDates = [];
                for (let i = 0; i < 7; i++) {
                    const d = new Date();
                    d.setDate(d.getDate() + i);
                    fallbackDates.push(d.toISOString().split('T')[0]);
                }

                const wt = 15; // default weight
                plan = {
                    generatedAt: new Date().toISOString(), goal,
                    days: [
                        {
                            date: fallbackDates[0], title: 'Push Day', type: 'strength', purpose: 'Chest and shoulders', status: 'pending',
                            exercises: [
                                { name: 'Jumping Jacks', type: 'warmup', target: { duration: 3 } },
                                { name: 'Dumbbell Chest Press', type: 'strength', target: { sets: 4, reps: 10, weight: wt } },
                                { name: 'Dumbbell Shoulder Press', type: 'strength', target: { sets: 3, reps: 10, weight: wt } },
                                { name: 'Dumbbell Lateral Raise', type: 'strength', target: { sets: 3, reps: 12, weight: wt - 5 } },
                                { name: 'Plank', type: 'timed', target: { duration: 45, sets: 3 } }
                            ]
                        },
                        {
                            date: fallbackDates[1], title: 'Leg Day', type: 'strength', purpose: 'Build leg strength', status: 'pending',
                            exercises: [
                                { name: 'Jumping Jacks', type: 'warmup', target: { duration: 3 } },
                                { name: 'Goblet Squat', type: 'strength', target: { sets: 4, reps: 10, weight: wt } },
                                { name: 'Dumbbell Lunge', type: 'strength', target: { sets: 3, reps: 12, weight: wt - 5 } },
                                { name: 'Dumbbell RDL', type: 'strength', target: { sets: 3, reps: 10, weight: wt } },
                                { name: 'Plank', type: 'timed', target: { duration: 45, sets: 3 } }
                            ]
                        },
                        {
                            date: fallbackDates[2], title: 'Cardio Day', type: 'cardio', purpose: 'Improve endurance', status: 'pending',
                            exercises: [
                                { name: 'Jumping Jacks', type: 'warmup', target: { duration: 3 } },
                                { name: 'Treadmill Run', type: 'cardio', target: { duration: 25 } },
                                { name: 'Plank', type: 'timed', target: { duration: 30, sets: 3 } }
                            ]
                        },
                        {
                            date: fallbackDates[3], title: 'Pull Day', type: 'strength', purpose: 'Back and biceps', status: 'pending',
                            exercises: [
                                { name: 'Jumping Jacks', type: 'warmup', target: { duration: 3 } },
                                { name: 'Dumbbell Row', type: 'strength', target: { sets: 4, reps: 10, weight: wt } },
                                { name: 'Bicep Curl', type: 'strength', target: { sets: 3, reps: 12, weight: wt - 5 } },
                                { name: 'Dumbbell Row', type: 'strength', target: { sets: 3, reps: 12, weight: wt } },
                                { name: 'Plank', type: 'timed', target: { duration: 45, sets: 3 } }
                            ]
                        },
                        {
                            date: fallbackDates[4], title: 'Full Body', type: 'strength', purpose: 'Total body workout', status: 'pending',
                            exercises: [
                                { name: 'Jumping Jacks', type: 'warmup', target: { duration: 3 } },
                                { name: 'Goblet Squat', type: 'strength', target: { sets: 3, reps: 10, weight: wt } },
                                { name: 'Dumbbell Chest Press', type: 'strength', target: { sets: 3, reps: 10, weight: wt } },
                                { name: 'Dumbbell Row', type: 'strength', target: { sets: 3, reps: 10, weight: wt } },
                                { name: 'Plank', type: 'timed', target: { duration: 45, sets: 3 } }
                            ]
                        },
                        {
                            date: fallbackDates[5], title: 'Active Recovery', type: 'cardio', purpose: 'Light movement', status: 'pending',
                            exercises: [
                                { name: 'Elliptical', type: 'cardio', target: { duration: 20 } },
                                { name: 'Plank', type: 'timed', target: { duration: 30, sets: 2 } }
                            ]
                        },
                        {
                            date: fallbackDates[6], title: 'Rest Day', type: 'rest', purpose: 'Complete recovery', status: 'pending',
                            exercises: []
                        }
                    ],
                    dailyMessage: 'Today: Push Day - 5 exercises targeting Chest and shoulders. Tomorrow: Leg Day.'
                };
                db.data.weeklyPlan = plan;
                await db.write();
            }
            isGeneratingPlan = false; // Release lock
        } else if (plan?.days) {
            // Only update status if we have a valid plan
            let changed = false;
            for (const day of plan.days) {
                if (day.date < today && day.status === 'pending') {
                    day.status = 'skipped';
                    changed = true;
                }
            }
            if (changed) await db.write();

        }

        // Generate images in background
        if (plan?.days) {
            (async () => {
                console.log('Starting background image generation...');
                let imgChanged = false;
                for (const day of plan.days) {
                    if (!day.exercises) continue;
                    for (const ex of day.exercises) {
                        if (ex.type !== 'warmup' && !ex.image) { // Generate for Strength, Cardio, Timed (Core)
                            // Check if image already exists on disk to avoid re-generating
                            const safeName = ex.name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
                            const filename = `${safeName}.png`;
                            if (fs.existsSync(`generated_images/${filename}`)) {
                                ex.image = `/images/${filename}`;
                                imgChanged = true;
                                continue;
                            }

                            console.log(`Generating image for: ${ex.name}`);
                            const imgUrl = await generateExerciseImage(ex.name);
                            if (imgUrl) {
                                ex.image = imgUrl; // Returns relative path now
                                imgChanged = true;
                                console.log(`Image saved: ${filename}`);
                            }
                        }
                    }
                }
                if (imgChanged) {
                    await db.write();
                    console.log('Plan updated with new images');
                }
            })();
        }

        res.json(plan);
    } catch (e) {
        isGeneratingPlan = false; // Release lock on error
        console.error('Weekly plan error:', e);
        res.status(500).json({ error: 'Failed' });
    }
});


app.get('/api/today', async (req, res) => {
    try {
        await db.read();
        const today = getDateStr();
        const plan = db.data.weeklyPlan;

        if (plan?.days) {
            const todayPlan = plan.days.find(d => d.date === today);
            if (todayPlan) {
                return res.json({
                    id: `plan-${today}`,
                    date: today,
                    title: todayPlan.title,
                    type: todayPlan.type,
                    purpose: todayPlan.purpose,
                    exercises: todayPlan.exercises || [],
                    status: todayPlan.status
                });
            }
        }
        res.json({ error: 'No workout today' });
    } catch (e) {
        console.error('Today error:', e);
        res.status(500).json({ error: 'Failed' });
    }
});

// AI daily check-in - uses pre-generated message from plan
app.get('/api/ai-checkin', async (req, res) => {
    try {
        await db.read();
        const today = getDateStr();
        const plan = db.data.weeklyPlan;

        if (!plan?.days) {
            return res.json({ message: 'Welcome! Your workout plan is being created.' });
        }

        const todayPlan = plan.days.find(d => d.date === today);
        const tomorrowPlan = plan.days.find(d => d.date > today);

        // If message is from a previous day or doesn't exist, regenerate it
        if (plan.messageDate !== today || !plan.dailyMessage) {
            const message = todayPlan
                ? `Today: ${todayPlan.title} - ${todayPlan.exercises?.length || 0} exercises targeting ${todayPlan.purpose || 'your goals'}.${tomorrowPlan ? ` Tomorrow: ${tomorrowPlan.title}.` : ''}`
                : 'Rest day - recovery is essential for progress.';

            plan.dailyMessage = message;
            plan.messageDate = today;
            await db.write();
        }

        res.json({
            message: plan.dailyMessage,
            todayType: todayPlan?.type,
            tomorrowTitle: tomorrowPlan?.title
        });
    } catch (e) {
        console.error('AI checkin error:', e);
        res.json({ message: 'Ready to work out!' });
    }
});

app.post('/api/skip-day', async (req, res) => {
    await db.read();
    const today = getDateStr();
    const plan = db.data.weeklyPlan;
    if (plan?.days) {
        const day = plan.days.find(d => d.date === today);
        if (day) day.status = 'skipped';
        await db.write();
    }
    res.json({ success: true });
});

app.post('/api/undo-skip', async (req, res) => {
    await db.read();
    const today = getDateStr();
    const plan = db.data.weeklyPlan;
    if (plan?.days) {
        const day = plan.days.find(d => d.date === today);
        if (day) day.status = 'pending';
        await db.write();
    }
    res.json({ success: true });
});

// Enhanced workout completion - tracks partial workouts
app.post('/api/workout/complete', async (req, res) => {
    await db.read();
    const { workoutId, isPartial, exercisesCompleted, totalExercises, date, completedAt } = req.body;
    const today = date || getDateStr();
    // Use provided completedAt or current time
    const completionTime = completedAt || new Date().toISOString();

    const plan = db.data.weeklyPlan;
    if (plan?.days) {
        // Find the day that matches the PLANNED date
        const day = plan.days.find(d => d.date === today);
        if (day) {
            day.status = 'completed';
            day.completionType = isPartial ? 'partial' : 'full';
            day.exercisesCompleted = exercisesCompleted;
            day.completedAt = completionTime; // Store exact completion time
        }
    }

    // Log with all details for AI to use
    db.data.logs.push({
        id: Date.now(),
        date: completionTime,
        type: 'workout_complete',
        value: today, // Planned date
        workoutId: workoutId, // Link to specific workout
        isPartial: !!isPartial,
        exercisesCompleted: exercisesCompleted || 0,
        totalExercises: totalExercises || 0
    });

    if (db.data.workoutProgress) delete db.data.workoutProgress[today];
    await db.write();
    res.json({ success: true });
});

app.post('/api/log', async (req, res) => {
    await db.read();
    const { exerciseIndex, setIndex, ...logData } = req.body;
    db.data.logs.push({ id: Date.now(), ...logData });

    const today = getDateStr();
    if (!db.data.workoutProgress) db.data.workoutProgress = {};
    db.data.workoutProgress[today] = { exerciseIndex, setIndex, lastUpdated: new Date().toISOString() };

    await db.write();
    res.json({ success: true });
});

app.get('/api/workout-progress', async (req, res) => {
    await db.read();
    const today = getDateStr();
    res.json(db.data.workoutProgress?.[today] || { exerciseIndex: 0, setIndex: 0 });
});

app.get('/api/logs', async (req, res) => {
    await db.read();
    let logs = db.data.logs || [];
    if (req.query.type) logs = logs.filter(l => l.type === req.query.type);
    res.json(logs);
});

app.get('/api/workouts', async (req, res) => {
    await db.read();
    const plan = db.data.weeklyPlan;
    res.json(plan?.days?.filter(d => d.status === 'completed') || []);
});

app.post('/api/user-profile', async (req, res) => {
    await db.read();
    const oldGoal = db.data.userProfile?.goal;
    db.data.userProfile = { ...db.data.userProfile, ...req.body };
    if (req.body.goal && req.body.goal !== oldGoal) {
        db.data.weeklyPlan = null;
    }
    await db.write();
    res.json({ success: true });
});

app.get('/api/user-profile', async (req, res) => {
    await db.read();
    res.json(db.data.userProfile || {});
});

app.listen(PORT, () => {
    console.log(`Vibe Fitness on http://localhost:${PORT}`);
    console.log(`AI: ${process.env.OPENAI_API_KEY ? '✓' : '✗'}`);
});
