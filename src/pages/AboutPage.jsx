// #/about  How to play and where the text comes from.
export default function AboutPage() {
  return (
    <section className="board">
      <h2 className="page-title">About</h2>
      <p>
        Scripture typing helps you practise typing while reading the Bible. Choose
        <b> Practice</b> for random verses or <b>Read a chapter</b> to type a chapter verse by verse.
      </p>
      <ul>
        <li>Your speed is in words per minute (5 characters = 1 word), counting correct characters only.</li>
        <li>Accuracy counts every key you pressed, including mistakes you fixed.</li>
        <li><kbd>Esc</kbd> restarts, <kbd>Enter</kbd> goes on once you finish.</li>
      </ul>
      <p>
        Bible text comes from the <a href="https://bible.helloao.org/">Free Use Bible API</a>.
        Each translation has its own license.
      </p>
    </section>
  );
}
