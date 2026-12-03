# Deploy CampusLoop to PythonAnywhere

Upload the project source to your PythonAnywhere home directory so that `~/CampusLoop/app.py` exists. In a PythonAnywhere Bash console, create a Python 3.12 virtual environment and install the dependencies:

```bash
mkvirtualenv --python=python3.12 campusloop
python -m pip install -r ~/CampusLoop/requirements.txt
if [ ! -f ~/.campusloop-secret ]; then
    (umask 077; python -c 'import secrets; print(secrets.token_hex(32))' > ~/.campusloop-secret)
fi
```

1. In the **Web** tab, add a web app with **Manual configuration** and select **Python 3.12**.
2. Set **Virtualenv** to `/home/YOURUSERNAME/.virtualenvs/campusloop`.
3. Open the **WSGI configuration file**. Replace its starter contents with [pythonanywhere_wsgi.py](pythonanywhere_wsgi.py), substituting your PythonAnywhere username.
4. Turn on **Force HTTPS**, reload the web app, and open its public HTTPS URL.

Use one web worker for the JSON file. Keep the session key in your PythonAnywhere home directory. CampusLoop creates `data/campusloop.json` after the first save.

To verify the deployment, create a test account and a sample contact, reload the app from the **Web** tab, and check that you can still log in and see the contact.

[PythonAnywhere Flask setup](https://help.pythonanywhere.com/pages/Flask/)
