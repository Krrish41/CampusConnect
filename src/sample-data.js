// Made-up students and events around `now`, so that there is always something to register for and to check in.
import { dateOf, newCode } from './rules.js';

export const DEMO_LOGINS = {
  student: { email: 'student@example.com', password: 'student-demo', name: 'Alex Student', studentId: 's1' },
  admin: { email: 'admin@example.com', password: 'admin-demo', name: 'Prof. Admin' },
};

const NAMES = [
  'Priya Patel', 'Jordan Lee', 'Sam Rivera', 'Maya Chen', 'Rohan Gupta', 'Nina Park', 'Aditi Rao', 'Omar Haddad',
  'Lena Fischer', 'Karthik Menon', 'Sofia Alves', 'Arjun Nair', 'Emily Clark', 'Yusuf Khan', 'Tara Bose', 'Daniel Kim',
  'Ishaan Verma', 'Grace Okafor', 'Meera Iyer', 'Lucas Martin', 'Ananya Das', 'Noah Weber', 'Zara Sheikh', 'Vivek Joshi',
  'Hana Sato', 'Dev Malhotra', 'Clara Novak', 'Rahul Singh', 'Mina Shah', 'Leo Costa', 'Kavya Reddy', 'Ben Harris',
  'Ritu Pillai', 'Marco Rossi', 'Fatima Ali', 'Nikhil Jain', 'Eva Lindberg', 'Sanjay Kumar', 'Aisha Bello',
];
// Title, days from today, time, venue, seats, registered students, Alex is one of them, picture, what it is about
const EVENTS = [
  ['Inter-Department Debate', -41, '15:00', 'Liberal Arts Hall', 70, 26, true, 'megaphone', 'Six departments, one motion, four minutes each.'],
  ['Annual Cultural Fest', -27, '16:00', 'Open Air Theatre', 250, 39, true, 'drum', 'Music, dance and food from every hostel block.'],
  ['Mental Health Awareness Walk', -16, '07:00', 'Campus Green Loop', 200, 31, false, 'ball', 'Three kilometres before breakfast, at a pace for talking.'],
  ['Placement Drive Prep', -9, '10:30', 'Career Cell Centre', 150, 34, true, 'laptop', 'Mock interviews with people who passed the real ones.'],
  ['Open Source Sprint', 0, '18:00', 'Code Garage', 60, 28, true, 'laptop', 'Pick an open issue, find a partner, and send your first pull request tonight.'],
  ['Robotics Workshop', 3, '10:00', 'Lab Complex 3', 40, 33, false, 'robot', 'Build a line follower from a box of parts and race it at four o’clock.'],
  ['Photography Club Exhibition', 5, '17:00', 'Fine Arts Gallery', 12, 12, false, 'camera', 'Twelve seats, twelve prints, and the people who took them.'],
  ['AI and Ethics Symposium', 8, '11:00', 'Apex Auditorium', 80, 37, true, 'scales', 'Who answers for a decision that a model has made? Three talks and an open floor.'],
  ['Spring Hackathon', 15, '09:00', 'Innovation Hub', 120, 38, false, 'keycaps', 'Thirty hours, teams of four, one working demo. Bring a charger.'],
  ['Guest Lecture: How Databases Fail', 19, '14:00', 'Seminar Hall B', 90, 17, false, 'database', 'Lost writes, torn pages and one very long night, told by the person on call.'],
  ['E-Sports Tournament', 24, '13:00', 'Digital Arena', 32, 21, false, 'joystick', 'Best of three, and the final on the big screen.'],
];
const CLOSED = 'Robotics Workshop';

function createRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function createSampleData(now) {
  const random = createRandom(7);
  const students = { s1: DEMO_LOGINS.student.name };
  NAMES.forEach((name, i) => (students[`s${i + 2}`] = name));
  const others = Object.keys(students).slice(1);

  const data = { seededOn: dateOf(now), students, events: [], tickets: [] };
  EVENTS.forEach(([title, days, time, venue, capacity, registered, withAlex, picture, about], i) => {
    const id = String(i + 1);
    const date = dateOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
    data.events.push({ id, title, date, time, venue, capacity, about, picture, open: title !== CLOSED });
    const seats = Array.from({ length: capacity }, (_, n) => n + 1);

    const guests = withAlex ? ['s1'] : [];
    for (let n = i * 5; guests.length < registered; n++) guests.push(others[n % others.length]);
    for (const studentId of guests) {
      // Of the guests of today some are in the hall already.
      const present = studentId === 's1' ? days < 0 && title !== 'Placement Drive Prep' : random() < (days < 0 ? 0.8 : days === 0 ? 0.4 : 0);
      const [seat] = seats.splice(Math.floor(random() * seats.length), 1);
      data.tickets.push({ code: newCode(data, random), eventId: id, studentId, seat, present });
    }
  });
  return data;
}
