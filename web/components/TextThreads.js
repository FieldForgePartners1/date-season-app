// The same Friday as two text threads, without and with Mallow. The second shows how it really works in
// "I'm planning" mode: one of you knows the plan, the other gets a clue. Made-up chats, so no names on them.
import Roamer from './Roamer';

const WITHOUT = [
  ['them', 'What do you want to do tonight?'],
  ['you', 'I don’t mind. You pick.'],
  ['them', 'Dinner?'],
  ['you', 'Where?'],
  ['them', 'Let’s just stay home.'],
];
const WITH = [
  ['you', 'I planned something for us tonight ❤️'],
  ['them', 'Wait, really? Where?'],
  ['you', 'Not telling. Here’s your clue.'],
  ['clue', 'I have lanes but no cars, and nobody plays in their own shoes.'],
  ['them', 'BOWLING?!'],
  ['you', 'Be ready at 7 😉'],
];

function Thread({ lines }) {
  return (
    <ol className="thread">
      {lines.map(([who, text]) => (
        <li key={text} data-who={who}>
          {who === 'clue' ? <><span className="eyebrow accent">Clue from Mallow</span><span className="serif">{text}</span></>
            : <><span className="sr-only">{who === 'you' ? 'You: ' : 'Them: '}</span>{text}</>}
        </li>
      ))}
    </ol>
  );
}

export default function TextThreads() {
  return (
    <section className="texts" aria-labelledby="tx-h">
      <h2 id="tx-h">Same two people. <em>A very different Friday.</em></h2>
      <div className="texts-pair">
        <div className="card without">
          <h3>Without Mallow</h3>
          <Thread lines={WITHOUT} />
        </div>
        <div className="card raised with-mallow">
          <h3>With Mallow</h3>
          <Thread lines={WITH} />
          <Roamer />
        </div>
      </div>
      <p className="muted texts-proof">Real places near you. We check published opening hours, so you don’t show up to find it closed.</p>
    </section>
  );
}
