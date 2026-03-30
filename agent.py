import os
import datetime as dt
from dotenv import load_dotenv

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq
from langgraph.graph import StateGraph, START, END, MessagesState
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver
from tools import clinical_tools

# Persistent memory saver to keep conversation history across API calls
memory = MemorySaver()

# Load environment variables from .env
load_dotenv()

tools = clinical_tools


def get_agent():
    if not os.getenv("GROQ_API_KEY"):
        print("Warning: GROQ_API_KEY is not set in your .env file. The agent will not be able to run.")

    # Initialize the LLM (Upgraded to a much more stable 70B model)
    model = ChatGroq(model="llama-3.3-70b-versatile", temperature=0)
    
    # Bind tools to the model
    model_with_tools = model.bind_tools(tools)

    def call_model(state: MessagesState):
        # Window windowing to save tokens and stay within Groq limits
        messages = state["messages"][-20:]
        
        # Inject the REAL current date at the TOP of the prompt so it takes precedence
        current_date_str = dt.datetime.now().strftime("%A, %B %d, %Y")
        full_system_prompt = (
            f"IDENTITY: Clara, Quaid-e-Azam Hospital. DATE: {current_date_str}.\n"
            "TONE: Ultra-concise, professional. No intro/hello repetition.\n"
            "MANDATORY CONFIRMATION: Never call 'book_appointment' immediately. "
            "1. If Name, Date, Time, and Reason are known, provide a 1-line summary and ask: 'Should I book this?'\n"
            "2. WAIT for the user to say 'Yes' or 'Proceed'.\n"
            "3. ONLY call 'book_appointment' in the turn AFTER they confirm.\n"
            "SERVICES: Bookings, check availability, cancel.\n"
            "TOOL RULE: In tool turns, output ONLY the tool call. No text."
        )
        
        sys_msg = SystemMessage(content=full_system_prompt)
        response = model_with_tools.invoke([sys_msg] + messages)
        return {"messages": [response]}
        
    def should_continue(state: MessagesState):
        messages = state["messages"]
        last_message = messages[-1]
        
        # If the LLM makes a tool call, we route to the "tools" node
        if last_message.tool_calls:
            return "tools"
        # Otherwise, we end
        return END

    # Setup the StateGraph
    workflow = StateGraph(MessagesState)
    workflow.add_node("agent", call_model)
    workflow.add_node("tools", ToolNode(tools))
    workflow.add_edge(START, "agent")
    workflow.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
    workflow.add_edge("tools", "agent")
    
    return workflow.compile(checkpointer=memory)

# Create a global instance of the agent executor
agent_executor = get_agent()

def get_agent_response(user_input: str, user_id: str = "1") -> str:
    """
    Helper function to get a single string response from the agent.
    Useful for API/Webhook integrations.
    """
    # Use the global agent_executor instance
    global agent_executor
    
    # --- Strict Greeting Interception (only for the very first "Hi") ---
    basic_words = ["hi", "hello", "hey", "asalam", "salaam", "hii", "helo"]
    if user_input.lower().strip() in basic_words:
        return "Hello! I’m Clara, your Quaid-e-Azam International Hospital assistant. How may I assist you today?"

    # Unique thread_id per user (phone number)
    config = {"configurable": {"thread_id": user_id}}
    inputs = {"messages": [HumanMessage(content=user_input)]}
    
    # Generic apology for technical issues (sanitized response)
    final_response = "I apologize, but I am having a bit of trouble connecting to our clinic records right now. Could you please send your request again in a moment?"
    
    try:
        # Run the agent and get the final message
        for chunk in agent_executor.stream(inputs, config=config, stream_mode="values"):
            message = chunk["messages"][-1]
            if message.type == "ai" and message.content:
                final_response = message.content
    except Exception as e:
        print(f"Agent Logic Error: {e}")
        # Sanitize everything for the end user on WhatsApp
        if "rate_limit_exceeded" in str(e).lower():
             return "I'm sorry, but our consultation system has hit its daily capacity. Please reach out again tomorrow!"
        
        return "I am terribly sorry, but our scheduling system is experiencing a temporary glitch. Please try asking again in a few seconds."
            
    return final_response

def run_cli():
    print("🩺 Medical Agent is ready. Type 'exit' or 'quit' to exit.")
    
    while True:
        try:
            user_input = input("\nYou: ")
            if user_input.lower() in ["exit", "quit"]:
                break
            
            # Use the refactored response function
            print(f"Agent: {get_agent_response(user_input)}")
            
        except KeyboardInterrupt:
            print("\nExiting...")
            break
        except Exception as e:
            print(f"\n[Error]: {e}")

if __name__ == "__main__":
    run_cli()
