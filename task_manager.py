import json

FILE_NAME = "tasks.json"


def load_tasks():
    try:
        with open(FILE_NAME, "r") as file:
            return json.load(file)

    except FileNotFoundError:
        return []


def save_tasks(tasks):
    with open(FILE_NAME, "w") as file:
        json.dump(tasks, file, indent=4)


def add_task():
    tasks = load_tasks()

    title = input("Enter task: ")

    if title.strip() == "":
        print("Task cannot be empty.")
        return

    task = {
        "title": title,
        "completed": False
    }

    tasks.append(task)

    save_tasks(tasks)

    print("Task added successfully!")


def show_tasks():
    tasks = load_tasks()

    if len(tasks) == 0:
        print("\nNo tasks yet.")
        return

    print("\n--- YOUR TASKS ---")

    for i, task in enumerate(tasks, start=1):

        if task["completed"]:
            status = "✓"
        else:
            status = " "

        print(f"{i}. [{status}] {task['title']}")


def show_task_count():
    tasks = load_tasks()

    print(f"\nYou have {len(tasks)} tasks.")


def complete_task():
    tasks = load_tasks()

    if len(tasks) == 0:
        print("\nThere are no tasks.")
        return

    show_tasks()

    choice = input("\nEnter task number to complete: ")

    if not choice.isdigit():
        print("Please enter a number.")
        return

    number = int(choice)

    if number < 1 or number > len(tasks):
        print("Invalid task number.")
        return

    tasks[number - 1]["completed"] = True

    save_tasks(tasks)

    print("Task completed!")


def delete_task():
    tasks = load_tasks()

    if len(tasks) == 0:
        print("\nThere are no tasks.")
        return

    show_tasks()

    choice = input("\nEnter task number to delete: ")

    if not choice.isdigit():
        print("Please enter a number.")
        return

    number = int(choice)

    if number < 1 or number > len(tasks):
        print("Invalid task number.")
        return

    deleted_task = tasks.pop(number - 1)

    save_tasks(tasks)

    print(f"Deleted: {deleted_task['title']}")


def edit_task():
    tasks = load_tasks()

    if len(tasks) == 0:
        print("\nThere are no tasks.")
        return

    show_tasks()

    choice = input("\nEnter task number to edit: ")

    if not choice.isdigit():
        print("Please enter a number.")
        return

    number = int(choice)

    if number < 1 or number > len(tasks):
        print("Invalid task number.")
        return

    new_title = input("Enter new task name: ")

    if new_title.strip() == "":
        print("Task cannot be empty.")
        return

    tasks[number - 1]["title"] = new_title

    save_tasks(tasks)

    print("Task updated!")


def search_tasks():
    tasks = load_tasks()

    if len(tasks) == 0:
        print("\nThere are no tasks.")
        return

    search = input("Search for: ").lower()

    found = False

    print("\n--- SEARCH RESULTS ---")

    for i, task in enumerate(tasks, start=1):

        if search in task["title"].lower():

            if task["completed"]:
                status = "✓"
            else:
                status = " "

            print(f"{i}. [{status}] {task['title']}")

            found = True

    if not found:
        print("No matching tasks found.")