import json
from pathlib import Path

FILE_PATH = Path(__file__).with_name("tasks.json")


def load_tasks():
    try:
        with open(FILE_PATH, "r", encoding="utf-8") as file:
            data = json.load(file)
            return data if isinstance(data, list) else []
    except FileNotFoundError:
        return []
    except json.JSONDecodeError:
        print("Warning: tasks.json is corrupted or empty. Starting with an empty list.")
        return []


def save_tasks(tasks):
    with open(FILE_PATH, "w", encoding="utf-8") as file:
        json.dump(tasks, file, indent=4, ensure_ascii=False)


def format_task(index, task):
    status = "✓" if task.get("completed") else " "
    return f"{index}. [{status}] {task.get('title', '')}"


def select_task_index(tasks, prompt):
    choice = input(prompt).strip()

    try:
        number = int(choice)
    except ValueError:
        print("Please enter a valid number.")
        return None

    if number < 1 or number > len(tasks):
        print("Invalid task number.")
        return None

    return number - 1


def add_task():
    tasks = load_tasks()

    title = input("Enter task: ").strip()

    if not title:
        print("Task cannot be empty.")
        return

    tasks.append({
        "title": title,
        "completed": False,
    })

    save_tasks(tasks)
    print("Task added successfully!")


def show_tasks(tasks=None):
    if tasks is None:
        tasks = load_tasks()

    if not tasks:
        print("\nNo tasks yet.")
        return

    print("\n--- YOUR TASKS ---")
    for i, task in enumerate(tasks, start=1):
        print(format_task(i, task))


def show_task_count():
    tasks = load_tasks()
    count = len(tasks)
    label = "task" if count == 1 else "tasks"
    print(f"\nYou have {count} {label}.")


def complete_task():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    show_tasks(tasks)

    index = select_task_index(tasks, "\nEnter task number to complete: ")
    if index is None:
        return

    if tasks[index].get("completed"):
        print("Task is already completed.")
        return

    tasks[index]["completed"] = True
    save_tasks(tasks)
    print("Task completed!")


def delete_task():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    show_tasks(tasks)

    index = select_task_index(tasks, "\nEnter task number to delete: ")
    if index is None:
        return

    deleted_task = tasks.pop(index)
    save_tasks(tasks)
    print(f"Deleted: {deleted_task['title']}")


def edit_task():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    show_tasks(tasks)

    index = select_task_index(tasks, "\nEnter task number to edit: ")
    if index is None:
        return

    new_title = input("Enter new task name: ").strip()
    if not new_title:
        print("Task cannot be empty.")
        return

    tasks[index]["title"] = new_title
    save_tasks(tasks)
    print("Task updated!")


def search_tasks():
    tasks = load_tasks()

    if not tasks:
        print("\nThere are no tasks.")
        return

    search = input("Search for: ").strip().lower()
    if not search:
        print("Search term cannot be empty.")
        return

    found = False
    print("\n--- SEARCH RESULTS ---")

    for i, task in enumerate(tasks, start=1):
        if search in task.get("title", "").lower():
            print(format_task(i, task))
            found = True

    if not found:
        print("No matching tasks found.")
