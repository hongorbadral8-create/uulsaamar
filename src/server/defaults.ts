import type { EventSettings, Guest, ProgramItem } from '../types.ts';

export const DEFAULT_PROGRAM: ProgramItem[] = [
  {
    time: '18:30',
    title: 'Хүндэтгэлийн улаан хивс ба угталт',
    description: 'Зочдыг угтах оргилуун дарсны ёслол, дурсгалын гэрэл зураг болон амьд хийлийн аялгуу.',
  },
  {
    time: '19:15',
    title: 'Хоёр оргилын нэгдэл — Нээлтийн ёслол',
    description: 'Уулс Заамар болон Шар Нарст ХХК-ийн шинэ жилийн нээлтийн хүндэтгэлийн ёслол, баярын хундага өргөх мөч.',
  },
  {
    time: '20:00',
    title: 'Баярын оройн зоог ба Алтан шагнал гардуулалт',
    description: 'Оны шилдэг уурхайчид, инженерүүд болон хамт олныг алдаршуулах хүндэтгэлийн ёслол.',
  },
  {
    time: '21:15',
    title: 'Оддын үдэш — Урлаг, амьд хөгжмийн тоглолт',
    description: 'Урилгаар оролцох уран бүтээлчдийн тоглолт, гэнэтийн бэлэг болон азтан шалгаруулах хөтөлбөр.',
  },
  {
    time: '22:30',
    title: 'Алтан шинэ жилийн бүжиг ба үдшийн цэнгүүн',
    description: 'DJ үдэшлэг, баярын оргилуун дарс болон дурсамжит шинэ жилийн үдэш.',
  },
];

export const DEFAULT_AUTH_SALT = '0ec6d762ce327351aafcf6290d1ae4b3';
export const DEFAULT_AUTH_HASH =
  'b123f8938da190cc11dbc984e5fc40ed1f754379fb4a092541c2cda0963465ab6aa8c341f84e1e1cad59bc5dc06f0b208fed2245e35e415ce2292a29a8d9dfe3';

export function createDefaultEventSettings(): EventSettings {
  return {
    id: 1,
    title: 'Алтан Оргил — Шинэ Жилийн Цэнгүүн',
    typewriter_motto: 'Хоёр оргилын нэгдэл — Алтан амжилтын шинэ жил',
    event_date: '2026-12-28T18:30:00',
    venue_name: 'Шангри-Ла Зочид Буудал, Их Танхим (Grand Ballroom)',
    google_maps_url: 'https://www.google.com/maps/search/?api=1&query=47.9126,106.9248',
    dress_code:
      'Алтан шаргал, гүн номин ногоон эсвэл сонгодог хар өнгийн үдшийн гоёл (Black Tie & Gold Accent)',
    program_json: DEFAULT_PROGRAM.map((item) => ({ ...item })),
    ceo_message:
      'Эрхэм хүндэт хамт олон, эрхэм зочид та бүхэнд айлчлан ирж буй шинэ оны мэндийг өргөн дэвшүүлье. Уулс Заамар болон Шар Нарст ХХК-ийн хамт олны хөдөлмөр зүтгэл, эв нэгдэл биднийг шинэ оргилд хүргэлээ. Алтан амжилт, шинэ зорилгоо хамтдаа тэмдэглэх шидэт өвлийн баярын үдэшт хүрэлцэн ирэхийг урьж байна.',
    ceo_name: 'Уулс Заамар, Шар Нарст ХХК-ийн Захирал',
  };
}

export function createSeedGuests(): Guest[] {
  const now = new Date().toISOString();
  return [
    {
      id: 1,
      name: 'Б. Тэмүүлэн',
      company: 'Уулс Заамар',
      slug: 'uuls-temuulen-demo',
      rsvp_status: 'pending',
      guest_count: 1,
      guest_note: '',
      device_token: null,
      opened_at: null,
      created_at: now,
    },
    {
      id: 2,
      name: 'Д. Сарангэрэл',
      company: 'Шар Нарст',
      slug: 'sharnarst-sarangerel-demo',
      rsvp_status: 'pending',
      guest_count: 1,
      guest_note: '',
      device_token: null,
      opened_at: null,
      created_at: now,
    },
    {
      id: 3,
      name: 'Э. Бат-Оргил',
      company: 'Уулс Заамар',
      slug: 'uuls-bat-orgil-2027',
      rsvp_status: 'pending',
      guest_count: 1,
      guest_note: '',
      device_token: null,
      opened_at: null,
      created_at: now,
    },
  ];
}
