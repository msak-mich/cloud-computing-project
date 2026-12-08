const objectCatalog = [
  {
    id: 'coffee-mug',
    name: 'Coffee mug',
    category: 'Kitchen',
    label: 'Mug',
    color: '#c8ccee',
    hints: [
      'I have one ear and hold something warm. What am I?',
      'My one ear is a handle.',
      'I often sit next to a coffee maker.',
    ],
  },
  {
    id: 'apple',
    retired: true,
    name: 'Apple',
    category: 'Fruit',
    label: 'Apple',
    color: '#fac5d1',
    hints: [
      'I grow on a tree and crunch when you bite me.',
      'I might be red, yellow, or green.',
      'I have seeds at the center and a stem on top.',
    ],
  },
  {
    id: 'banana',
    retired: true,
    name: 'Banana',
    category: 'Fruit',
    label: 'Banana',
    color: '#ffe5a0',
    hints: [
      'I wear a yellow coat and bend like a crescent.',
      'You peel me before your first bite.',
      'I grow in bunches and often go into smoothies.',
    ],
  },
  {
    id: 'book',
    retired: true,
    name: 'Book',
    category: 'Desk',
    label: 'Book',
    color: '#cedfbb',
    hints: [
      'I have a spine but no bones. I can tell a story.',
      'You turn my pages to see what comes next.',
      'You can borrow me from a library.',
    ],
  },
  {
    id: 'remote-control',
    name: 'Remote control',
    category: 'Electronics',
    label: 'Remote Control',
    color: '#d6cbe7',
    hints: [
      'I am covered in buttons and work from the couch.',
      'You point me at a screen to change what it does.',
      'I can turn up the volume without leaving your seat.',
    ],
  },
  {
    id: 'key',
    name: 'Key',
    category: 'Everyday',
    label: 'Key',
    color: '#b3dbf5',
    hints: [
      'I have teeth but cannot bite. A turn gets you inside.',
      'I often travel on a ring in your pocket.',
      'I fit into a lock.',
    ],
  },
  {
    id: 'phone',
    name: 'Phone',
    category: 'Electronics',
    label: 'Mobile Phone',
    color: '#f0dfac',
    hints: [
      'I bring distant voices close enough to fit in a pocket.',
      'A tap wakes my screen.',
      'You use me to call and text.',
    ],
  },
  {
    id: 'wallet',
    name: 'Wallet',
    category: 'Everyday',
    label: 'Wallet',
    color: '#ebccd0',
    hints: [
      'I fold around what helps you pay.',
      'I often ride in a pocket or bag.',
      'I have slots for cards and space for cash.',
    ],
  },
  {
    id: 'watch',
    name: 'Watch',
    category: 'Everyday',
    label: 'Wristwatch',
    color: '#cedec9',
    hints: [
      'I move all day while staying in the same place.',
      'A strap keeps me close at hand.',
      'I tell the time from your wrist.',
    ],
  },
].map((object) => ({ ...object, image: `/objects/${object.id}.jpg` }));

export const objects = objectCatalog.filter((object) => !object.retired);
export const objectsById = Object.fromEntries(objectCatalog.map((object) => [object.id, object]));

export function wrapForDisplay(message) {
  const lines = [];

  for (const paragraph of message.split('\n')) {
    let remaining = paragraph.trim();
    if (!remaining) {
      lines.push('');
      continue;
    }
    while (remaining.length > 16) {
      const lastSpace = remaining.lastIndexOf(' ', 16);
      const end = lastSpace > 0 ? lastSpace : 16;
      lines.push(remaining.slice(0, end));
      remaining = remaining.slice(end).trimStart();
    }
    lines.push(remaining);
  }

  return lines.slice(0, 5).join('\n');
}
