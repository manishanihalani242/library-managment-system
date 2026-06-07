// ============================================================
//  LIBRARY MANAGEMENT SYSTEM — OOP JavaScript
//  Fine rate: Rs 5 per day overdue
// ============================================================


// ─────────────────────────────────────────────────────────────
// CLASS: Book
// ─────────────────────────────────────────────────────────────
class Book {
  constructor(id, title, author, isbn, genre, copies) {
    this.id        = id;
    this.title     = title;
    this.author    = author;
    this.isbn      = isbn;
    this.genre     = genre;
    this.copies    = copies;
    this.available = copies;   // decrements on checkout
  }

  isAvailable() {
    return this.available > 0;
  }

  checkOut() {
    if (!this.isAvailable()) throw new Error(`"${this.title}" has no available copies.`);
    this.available--;
  }

  checkIn() {
    if (this.available >= this.copies) throw new Error(`All copies of "${this.title}" are already in.`);
    this.available++;
  }

  toString() {
    return `[${this.id}] "${this.title}" by ${this.author} | ${this.available}/${this.copies} available`;
  }
}


// ─────────────────────────────────────────────────────────────
// CLASS: Member
// ─────────────────────────────────────────────────────────────
class Member {
  constructor(name, memberId) {
    this.name     = name;
    this.memberId = memberId;
  }

  toString() {
    return `${this.name} (${this.memberId})`;
  }
}


// ─────────────────────────────────────────────────────────────
// CLASS: IssuedRecord
// ─────────────────────────────────────────────────────────────
class IssuedRecord {
  static FINE_PER_DAY = 5;   // Rs per day

  constructor(id, book, member, dueDate) {
    this.id         = id;
    this.bookId     = book.id;
    this.bookTitle  = book.title;
    this.memberName = member.name;
    this.memberId   = member.memberId;
    this.issueDate  = IssuedRecord.today();
    this.dueDate    = dueDate;   // "YYYY-MM-DD"
    this.returnDate = null;
    this.fine       = 0;
  }

  // ── Helpers ──────────────────────────────────────────────
  static today() {
    return new Date().toISOString().split('T')[0];
  }

  static daysBetween(dateA, dateB) {
    // Returns positive number of days from dateA → dateB
    return Math.floor((new Date(dateB) - new Date(dateA)) / 86_400_000);
  }

  // ── State ────────────────────────────────────────────────
  isActive() {
    return this.returnDate === null;
  }

  isOverdue() {
    return this.isActive() && IssuedRecord.today() > this.dueDate;
  }

  overdueDays() {
    if (!this.isOverdue()) return 0;
    return IssuedRecord.daysBetween(this.dueDate, IssuedRecord.today());
  }

  // ── Fine calculation ─────────────────────────────────────
  calculateFine(returnDate) {
    if (returnDate > this.dueDate) {
      const daysLate = IssuedRecord.daysBetween(this.dueDate, returnDate);
      return daysLate * IssuedRecord.FINE_PER_DAY;
    }
    return 0;
  }

  // ── Process return ───────────────────────────────────────
  processReturn(returnDate) {
    if (!this.isActive()) throw new Error(`Record ${this.id} is already closed.`);
    this.returnDate = returnDate;
    this.fine       = this.calculateFine(returnDate);
    return this.fine;
  }

  toString() {
    const status = this.returnDate
      ? `Returned ${this.returnDate}${this.fine ? ` | Fine: Rs ${this.fine}` : ''}`
      : this.isOverdue()
        ? `OVERDUE by ${this.overdueDays()} day(s)`
        : `Due ${this.dueDate}`;
    return `[${this.id}] "${this.bookTitle}" → ${this.memberName} | ${status}`;
  }
}


// ─────────────────────────────────────────────────────────────
// CLASS: Library
// ─────────────────────────────────────────────────────────────
class Library {
  constructor(name = 'City Library') {
    this.name      = name;
    this.books     = [];
    this.records   = [];
    this._bookSeq  = 0;
    this._recSeq   = 0;
  }

  // ── ID generators ────────────────────────────────────────
  _nextBookId() { return 'BK' + String(++this._bookSeq).padStart(3, '0'); }
  _nextRecId()  { return 'IS' + String(++this._recSeq).padStart(3, '0');  }

  // ── Book CRUD ─────────────────────────────────────────────
  addBook(title, author, isbn, genre, copies = 1) {
    const book = new Book(this._nextBookId(), title, author, isbn, genre, copies);
    this.books.push(book);
    return book;
  }

  removeBook(bookId) {
    const book = this.findBook(bookId);
    if (!book) throw new Error(`Book ${bookId} not found.`);
    if (book.available < book.copies) throw new Error(`Cannot remove — ${book.copies - book.available} copy/copies currently issued.`);
    this.books = this.books.filter(b => b.id !== bookId);
    return book;
  }

  findBook(bookId) {
    return this.books.find(b => b.id === bookId) || null;
  }

  // ── Search ───────────────────────────────────────────────
  searchBooks(query) {
    const q = query.toLowerCase();
    return this.books.filter(b =>
      b.title.toLowerCase().includes(q)  ||
      b.author.toLowerCase().includes(q) ||
      b.isbn.includes(q)                 ||
      b.genre.toLowerCase().includes(q)
    );
  }

  availableBooks() {
    return this.books.filter(b => b.isAvailable());
  }

  // ── Issue a book ─────────────────────────────────────────
  issueBook(bookId, memberName, memberId, dueDate) {
    const book   = this.findBook(bookId);
    if (!book) throw new Error(`Book ${bookId} not found.`);
    if (!book.isAvailable()) throw new Error(`No available copies of "${book.title}".`);

    book.checkOut();
    const member = new Member(memberName, memberId);
    const record = new IssuedRecord(this._nextRecId(), book, member, dueDate);
    this.records.push(record);
    return record;
  }

  // ── Return a book ────────────────────────────────────────
  returnBook(recordId, returnDate = IssuedRecord.today()) {
    const record = this.findRecord(recordId);
    if (!record)          throw new Error(`Record ${recordId} not found.`);
    if (!record.isActive()) throw new Error(`Record ${recordId} is already closed.`);

    const fine = record.processReturn(returnDate);
    const book = this.findBook(record.bookId);
    if (book) book.checkIn();
    return { record, fine };
  }

  // ── Record helpers ────────────────────────────────────────
  findRecord(recordId) {
    return this.records.find(r => r.id === recordId) || null;
  }

  activeRecords()   { return this.records.filter(r => r.isActive()); }
  overdueRecords()  { return this.records.filter(r => r.isOverdue()); }
  fineRecords()     { return this.records.filter(r => r.returnDate && r.fine > 0); }
  totalFinesCollected() { return this.fineRecords().reduce((s, r) => s + r.fine, 0); }

  // ── Stats summary ─────────────────────────────────────────
  stats() {
    return {
      totalBooks   : this.books.reduce((s, b) => s + b.copies, 0),
      available    : this.books.reduce((s, b) => s + b.available, 0),
      activeIssued : this.activeRecords().length,
      overdue      : this.overdueRecords().length,
      finesCollected: this.totalFinesCollected(),
    };
  }
}


// ============================================================
//  DEMO / USAGE
// ============================================================

const lib = new Library('Public Library');

// Add books
const b1 = lib.addBook('The Pragmatic Programmer', 'Andrew Hunt',       '9780135957059', 'Technology', 3);
const b2 = lib.addBook('Sapiens',                  'Yuval Noah Harari', '9780062316097', 'History',    2);
const b3 = lib.addBook('Clean Code',               'Robert C. Martin',  '9780132350884', 'Technology', 2);
const b4 = lib.addBook('Atomic Habits',            'James Clear',       '9780735211292', 'Non-fiction',3);

console.log('=== All Books ===');
lib.books.forEach(b => console.log(b.toString()));

// Issue books
const rec1 = lib.issueBook(b1.id, 'Ali Hassan', 'M-001', '2026-06-20');
const rec2 = lib.issueBook(b3.id, 'Sara Malik',  'M-002', '2026-05-20'); // will be overdue
console.log('\n=== Active Issues ===');
lib.activeRecords().forEach(r => console.log(r.toString()));

// Search
console.log('\n=== Search: "tech" ===');
lib.searchBooks('tech').forEach(b => console.log(b.toString()));

// Return on time
const { fine: fine1 } = lib.returnBook(rec1.id, '2026-06-18');
console.log(`\nReturn rec1 — Fine: Rs ${fine1}`);   // Rs 0

// Return late (18 days past due)
const { fine: fine2 } = lib.returnBook(rec2.id, '2026-06-07');
console.log(`Return rec2 — Fine: Rs ${fine2}`);     // Rs 18*5 = 90

// Stats
console.log('\n=== Library Stats ===');
console.log(lib.stats());

// Fine history
console.log('\n=== Fine Records ===');
lib.fineRecords().forEach(r => console.log(r.toString()));