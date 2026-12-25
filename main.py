from task_manager import (
    add_task,
    show_tasks,
    show_task_count,
    complete_task,
    delete_task,
    edit_task,
    search_tasks,
)


def show_menu():
    print("\n==============================")
    print("       TASK MANAGER")
    print("==============================")
    print("1. Add task")
    print("2. Show tasks")
    print("3. Number of tasks")
    print("4. Complete task")
    print("5. Delete task")
    print("6. Edit task")
    print("7. Search tasks")
    print("8. Exit")
    print("==============================")


def main():
    while True:
        show_menu()

        try:
            choice = input("Choose an option: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nGoodbye!")
            break

        if choice == "1":
            add_task()
        elif choice == "2":
            show_tasks()
        elif choice == "3":
            show_task_count()
        elif choice == "4":
            complete_task()
        elif choice == "5":
            delete_task()
        elif choice == "6":
            edit_task()
        elif choice == "7":
            search_tasks()
        elif choice == "8":
            print("\nGoodbye!")
            break
        else:
            print("\nInvalid option. Please choose 1-8.")


if __name__ == "__main__":
    main()
