require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

// A date `days` from today at `time` Addis Ababa time, so seeded events are upcoming.
const at = (days, time) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const day = date.toISOString().slice(0, 10);
  return new Date(`${day}T${time}:00+03:00`);
};

async function main() {
  // Seed an admin only when credentials are supplied; never ship a default password.
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 8) {
      throw new Error('ADMIN_PASSWORD must be at least 8 characters');
    }
    await prisma.admin.upsert({
      where: { email: adminEmail },
      update: {},
      create: { email: adminEmail, password: await bcrypt.hash(adminPassword, 10) },
    });
    console.log(`Admin user ${adminEmail} seeded`);
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin user');
  }

  const events = [
    {
      title: 'Addis Music Festival',
      description: 'A grand celebration of Ethiopian music featuring top artists from across the country.',
      category: 'Music',
      city: 'Addis Ababa',
      location_name: 'Meskel Square',
      start_date: at(7, '18:00'),
      end_date: at(7, '23:59'),
      image_url: 'https://images.unsplash.com/photo-1514525253361-bee243870eb2?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Addis Entertainment',
      organizer_email: 'info@addisent.com',
      is_free: false,
      ticket_price: 500,
      ticket_capacity: 2000,
      status: 'approved',
    },
    {
      title: 'Tech Expo Ethiopia',
      description: 'The largest technology exhibition in East Africa, showcasing the latest innovations.',
      category: 'Tech',
      city: 'Addis Ababa',
      location_name: 'Millennium Hall',
      start_date: at(16, '09:00'),
      end_date: at(18, '17:00'),
      image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Ethio Tech Hub',
      organizer_email: 'contact@ethiotech.com',
      is_free: true,
      status: 'approved',
    },
    {
      title: 'Dire Dawa Cultural Night',
      description: 'An evening of traditional dance, music, and food representing the diverse cultures of Dire Dawa.',
      category: 'Culture',
      city: 'Dire Dawa',
      location_name: 'Dire Dawa Stadium',
      start_date: at(25, '19:00'),
      end_date: at(25, '23:00'),
      image_url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Dire Events',
      organizer_email: 'events@dire.com',
      is_free: true,
      status: 'approved',
    },
    {
      title: 'Hawassa Lake Marathon',
      description: 'A scenic marathon around the beautiful Lake Hawassa, open to all fitness levels.',
      category: 'Sports',
      city: 'Hawassa',
      location_name: 'Hawassa Lake Side',
      start_date: at(34, '06:00'),
      end_date: at(34, '12:00'),
      image_url: 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Hawassa Athletics',
      organizer_email: 'run@hawassa.com',
      is_free: false,
      ticket_price: 300,
      ticket_capacity: 1500,
      status: 'approved',
    },
    {
      title: 'Gondar Heritage Tour',
      description: 'Explore the historical castles and churches of Gondar with expert local guides.',
      category: 'Culture',
      city: 'Gondar',
      location_name: 'Fasil Ghebbi',
      start_date: at(43, '08:00'),
      end_date: at(43, '16:00'),
      image_url: 'https://images.unsplash.com/photo-1548013146-72479768bbaa?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Gondar Tours',
      organizer_email: 'info@gondartours.com',
      is_free: false,
      ticket_price: 250,
      ticket_capacity: 60,
      status: 'approved',
    },
    {
      title: 'Bahir Dar Food Festival',
      description: 'Taste the best of Ethiopian cuisine by the shores of Lake Tana.',
      category: 'Food',
      city: 'Bahir Dar',
      location_name: 'Lake Tana Front',
      start_date: at(52, '11:00'),
      end_date: at(52, '21:00'),
      image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Lake Tana Eats',
      organizer_email: 'food@tana.com',
      is_free: true,
      status: 'approved',
    },
    {
      title: 'Ethio Business Forum',
      description: 'A networking event for entrepreneurs and investors to discuss the future of Ethiopian economy.',
      category: 'Business',
      city: 'Addis Ababa',
      location_name: 'Sheraton Addis',
      start_date: at(61, '09:00'),
      end_date: at(61, '17:00'),
      image_url: 'https://images.unsplash.com/photo-1475721027185-404ece7741ec?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Business Connect',
      organizer_email: 'info@bizconnect.com',
      is_free: false,
      ticket_price: 1200,
      ticket_capacity: 300,
      status: 'approved',
    },
    {
      title: 'Addis Tech Summit',
      description: 'Deep dive into software development and AI trends with global speakers.',
      category: 'Tech',
      city: 'Addis Ababa',
      location_name: 'Science Museum',
      start_date: at(70, '09:00'),
      end_date: at(71, '18:00'),
      image_url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Code Ethiopia',
      organizer_email: 'dev@codeethio.com',
      is_free: true,
      status: 'approved',
    },
    {
      title: 'Gondar Art Exhibition',
      description: 'A showcase of contemporary Ethiopian art by local and international artists.',
      category: 'Art',
      city: 'Gondar',
      location_name: 'Gondar Art Gallery',
      start_date: at(79, '10:00'),
      end_date: at(89, '18:00'),
      image_url: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'Art Gondar',
      organizer_email: 'gallery@artgondar.com',
      is_free: true,
      status: 'approved',
    },
    {
      title: 'Hawassa Education Fair',
      description: 'Information session for students looking for higher education opportunities in Ethiopia and abroad.',
      category: 'Education',
      city: 'Hawassa',
      location_name: 'Hawassa University',
      start_date: at(88, '08:30'),
      end_date: at(88, '16:30'),
      image_url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&q=80&w=1000',
      organizer_name: 'EduLink Ethiopia',
      organizer_email: 'info@edulink.com',
      is_free: true,
      status: 'approved',
    },
  ];

  let created = 0;
  for (const event of events) {
    const exists = await prisma.event.findFirst({ where: { title: event.title } });
    if (!exists) {
      await prisma.event.create({ data: event });
      created += 1;
    }
  }
  console.log(`${created} sample event(s) created, ${events.length - created} already existed`);

  console.log('Seed data inserted successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
