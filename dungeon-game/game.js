'use strict';

const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

/* ---------- Абстракція: базовий клас ---------- */
class Character {
  // Інкапсуляція: приватні поля (недоступні ззовні)
  #name;
  #health;
  #maxHealth;
  #strength;

  constructor(name, health, strength) {
    if (new.target === Character) {
      throw new TypeError('Character — абстрактний клас, створюйте Player або Monster');
    }
    this.#name = name;
    this.#maxHealth = health;
    this.#health = health;
    this.#strength = strength;
  }

  // Геттери — доступ лише для читання
  get name() { return this.#name; }
  get health() { return this.#health; }
  get maxHealth() { return this.#maxHealth; }
  get strength() { return this.#strength; }

  // Перевірка здоров'я
  isAlive() { return this.#health > 0; }

  // Отримання шкоди (повертає реально отриману шкоду)
  takeDamage(amount) {
    const damage = Math.max(0, Math.floor(amount));
    this.#health = Math.max(0, this.#health - damage);
    return damage;
  }

  heal(amount) {
    const before = this.#health;
    this.#health = Math.min(this.#maxHealth, this.#health + amount);
    return this.#health - before;
  }

  // Абстрактний метод — кожен нащадок реалізує по-своєму
  calculateDamage() {
    throw new Error('Метод calculateDamage() має бути реалізований у нащадку');
  }

  // Атака
  attack(target) {
    const damage = this.calculateDamage();
    const dealt = target.takeDamage(damage);
    console.log(`${this.name} атакує ${target.name} і завдає ${dealt} шкоди.`);
    return dealt;
  }

  // Відображення інформації
  getInfo() {
    return `${this.name} | HP: ${this.health}/${this.maxHealth} | Сила: ${this.strength}`;
  }
}

/* ---------- Наслідування: Player ---------- */
class Player extends Character {
  #potions;

  constructor(name, health = 100, strength = 15, potions = 3) {
    super(name, health, strength);
    this.#potions = potions;
  }

  get potions() { return this.#potions; }

  // Поліморфізм: своя формула шкоди (20% шанс критичного удару)
  calculateDamage() {
    const base = randomInt(this.strength - 5, this.strength + 5);
    return Math.random() < 0.2 ? base * 2 : base;
  }

  usePotion() {
    if (this.#potions <= 0) {
      console.log('У вас не залишилось зілль!');
      return false;
    }
    this.#potions--;
    const healed = this.heal(30);
    console.log(`${this.name} п'є зілля та відновлює ${healed} HP. Залишилось зілль: ${this.#potions}.`);
    return true;
  }

  addPotion() { this.#potions++; }

  // Поліморфізм: розширене перевизначення getInfo
  getInfo() {
    return `[Гравець] ${super.getInfo()} | Зілля: ${this.#potions}`;
  }
}

/* ---------- Наслідування: Monster ---------- */
class Monster extends Character {
  constructor(name, health, strength) {
    super(name, health, strength);
  }

  // Поліморфізм: інша формула шкоди, без критів
  calculateDamage() {
    return randomInt(this.strength - 3, this.strength + 3);
  }

  getInfo() {
    return `[Монстр] ${super.getInfo()}`;
  }
}

// Ще один рівень наслідування: бос люттєшіє при низькому здоров'ї
class Boss extends Monster {
  calculateDamage() {
    const base = super.calculateDamage();
    const enraged = this.health < this.maxHealth / 2;
    if (enraged) console.log(`${this.name} у люті! Шкода зростає.`);
    return enraged ? Math.floor(base * 1.5) : base;
  }

  getInfo() {
    return `${super.getInfo()} (БОС)`;
  }
}

/* ---------- Керування грою ---------- */
class Game {
  #player;
  #rooms;
  #rl;

  constructor(player) {
    this.#player = player;
    this.#rl = readline.createInterface({ input: stdin, output: stdout });
    this.#rooms = [
      { description: 'Темний коридор. Тут нічого немає.', type: 'empty' },
      { description: 'Кімната зі скринею.', type: 'treasure' },
      { description: 'Печера з гобліном!', type: 'monster', create: () => new Monster('Гоблін', 40, 8) },
      { description: 'Зала з орком!', type: 'monster', create: () => new Monster('Орк', 60, 12) },
      { description: 'Лігво дракона!', type: 'monster', create: () => new Boss('Дракон', 30, 8) },
    ];
  }

  async #ask(question) {
    return (await this.#rl.question(question)).trim();
  }

  async run() {
    console.log('=== ПІДЗЕМЕЛЛЯ ===');
    console.log(this.#player.getInfo());

    for (const [i, room] of this.#rooms.entries()) {
      console.log(`\n--- Кімната ${i + 1}/${this.#rooms.length} ---`);
      console.log(room.description);

      const survived = await this.#enterRoom(room);
      if (!survived) break;
    }

    this.#showResult();
    this.#rl.close();
  }

  async #enterRoom(room) {
    switch (room.type) {
      case 'treasure':
        this.#player.addPotion();
        console.log('Ви знайшли зілля лікування!');
        return true;
      case 'monster':
        return this.#fight(room.create());
      default:
        return true;
    }
  }

  async #fight(monster) {
    console.log(monster.getInfo());

    while (this.#player.isAlive() && monster.isAlive()) {
      console.log(`\n${this.#player.getInfo()}\n${monster.getInfo()}`);
      const choice = await this.#ask('1 - Атакувати, 2 - Випити зілля: ');

      if (choice === '1') {
        this.#player.attack(monster);
      } else if (choice === '2') {
        if (!this.#player.usePotion()) continue; // хід не втрачається
      } else {
        console.log('Невідома команда.');
        continue;
      }

      if (monster.isAlive()) monster.attack(this.#player);
    }

    if (this.#player.isAlive()) console.log(`\n${monster.name} переможений!`);
    return this.#player.isAlive();
  }

  #showResult() {
    console.log('\n=== РЕЗУЛЬТАТ ===');
    console.log(
      this.#player.isAlive()
        ? `Перемога! ${this.#player.name} пройшов усі кімнати.`
        : `Поразка. ${this.#player.name} загинув.`
    );
  }
}

/* ---------- Точка входу ---------- */
async function main() {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const name = (await rl.question("Введіть ім'я героя: ")).trim() || 'Герой';
  rl.close();

  const game = new Game(new Player(name));
  await game.run();
}

main();