# Daylight – Cloud Application and Kubernetes Deployment Notes

## 1. Creating the Kubernetes Cluster

- Used Minikube to create a Kubernetes cluster.
- Used Docker as the Minikube driver.
- Used kubectl to manage and communicate with Kubernetes.
- Started the cluster using:
  ```bash
  minikube start --driver=docker
  ```
- Kubernetes manages the application containers and automatically replaces pods if they stop or fail.

## 2. Creating Kubernetes Configuration Files

- Created five YAML files inside the `kubernetes` directory:
  - `flask-deployment.yaml`
  - `flask-service.yaml`
  - `mysql-deployment.yaml`
  - `mysql-service.yaml`
  - `mysql-pvc.yaml`
- These files define how the application, database, networking, and storage are deployed.
- Used `kubectl apply -f` to create the Kubernetes resources from these files.

## 3. Deploying MySQL

- Used the `mysql:8.0` Docker image.
- Created one MySQL pod using a Deployment.
- Created a ClusterIP Service on port 3306 so Flask could connect to MySQL internally.
- Used a PersistentVolumeClaim (PVC) to request 1 GiB of storage.
- Mounted persistent storage to `/var/lib/mysql`.
- Created a ConfigMap containing the SQL initialization file.
- Verified that MySQL created the database, user, and tables.

## 4. Deploying Flask

- Built a Docker image named `daylight-flask:latest`.
- Created a Kubernetes Deployment with three Flask replicas.
- Configured the containers to use port 5000.
- Created a NodePort Service using port 30080.
- Configured Flask to connect to MySQL using the internal service name `mysql`.
- Kubernetes distributes application pods and replaces them when necessary.

## 5. ConfigMaps and Secrets

- Created ConfigMaps to store database configuration, including the database name, hostname, port, and username.
- Created a ConfigMap containing the MySQL initialization SQL file.
- Created Kubernetes Secrets to store sensitive values such as Flask secret keys and database passwords.
- Used environment variables to pass these values into the containers.

## 6. Testing Kubernetes Persistence

- Deleted Flask pods to verify that Kubernetes automatically recreated them.
- Deleted the MySQL pod to verify that Kubernetes recreated it.
- Confirmed that existing tasks remained in the database.
- This demonstrated that the PersistentVolumeClaim preserved database data when the MySQL pod was replaced.

## 7. Initial Deployment to AWS EC2

- Created a c7i-flex.large EC2 instance running Amazon Linux 2023.
- Installed Docker, Minikube, kubectl, and Git.
- Cloned the public GitHub repository onto the EC2 instance.
- Built the Flask Docker image on EC2.
- Loaded the image into Minikube.
- Created the required Kubernetes ConfigMaps and Secrets.
- Applied the Kubernetes YAML files to deploy the application and database.
- Verified that the Flask and MySQL pods were running.

The initial deployment process was:

1. Create the EC2 instance.
2. Install the required software.
3. Clone the GitHub repository.
4. Build the Docker image.
5. Load the image into Minikube.
6. Create the Kubernetes configuration resources.
7. Apply the deployment and service YAML files.
8. Verify that the application is running.

## 8. Updating the Backend Through GitHub

GitHub is used to store and manage the project's source code.

When backend code changes are made:

1. Make changes to the Flask application locally.
2. Commit and push the changes to GitHub.
3. Connect to the EC2 instance.
4. Navigate to the project directory.
5. Pull the latest code from GitHub.
6. Rebuild the Docker image.
7. Load the updated image into Minikube.
8. Restart the Kubernetes Deployment.

The update commands are:

```bash
git pull origin main

docker build --no-cache -t daylight-flask:latest .

minikube image load daylight-flask:latest --overwrite=true

kubectl rollout restart deployment/daylight-flask

kubectl rollout status deployment/daylight-flask
```

Kubernetes replaces the old Flask pods with new pods running the updated application.

This allows backend updates without having to recreate the entire EC2 instance or Kubernetes cluster.

## 9. Connecting the Backend to the Internet

- Used Kubernetes port forwarding to expose the Flask service on EC2 port 5000.
- Started port forwarding in the background so it continued running after closing the terminal.
- Added an inbound TCP security group rule for port 5000, restricted to my IP address.
- Used the EC2 public IP address to reach the Flask application.
- Verified the connection using:
  ```bash
  curl -I http://localhost:5000
  ```
- Received an HTTP 200 OK response, confirming that Flask was responding successfully.

## 10. API Gateway

AWS API Gateway acts as the connection between the frontend and the Flask backend.

Instead of having the frontend send requests directly to the EC2 server, it sends requests to API Gateway.

API Gateway forwards those requests to the Flask application on EC2 using HTTP proxy integrations.

This allows a secure connection with HTTPS from AWS amplify to communicate with HTTP backend.

Examples of API routes:

| Frontend request | Flask endpoint |
|---|---|
| GET `/tasks` | GET `/api/tasks/` |
| POST `/tasks` | POST `/api/tasks/` |
| PUT `/tasks/{task_id}` | PUT `/api/tasks/{task_id}` |
| PATCH `/tasks/{task_id}` | PATCH `/api/tasks/{task_id}/complete` |
| POST `/auth/login` | POST `/api/auth/login` |
| POST `/auth/register` | POST `/api/auth/register` |
| GET `/auth/me` | GET `/api/auth/me` |
| POST `/auth/logout` | POST `/api/auth/logout` |

API Gateway responsibilities:

- Receives frontend HTTP requests.
- Forwards requests to the correct Flask endpoint.
- Passes request data, headers, and responses between the frontend and backend.
- Handles CORS preflight requests through OPTIONS methods.
- Allows the frontend and backend to communicate across different domains.

## 11. How the Frontend Communicates With the Backend

The frontend is a static website hosted through AWS Amplify.

JavaScript makes API requests using the API Gateway URL.

The communication process works like this:

1. A user opens the Daylight website.
2. The frontend JavaScript sends a request to API Gateway.
3. API Gateway forwards the request to the EC2 instance.
4. Flask receives the request and processes the requested action.
5. Flask communicates with the MySQL database when necessary.
6. Flask sends a response back through API Gateway.
7. JavaScript receives the response and updates the website.

For example, when a user creates a task:

- JavaScript sends a POST request containing the task information.
- API Gateway forwards the request to Flask.
- Flask validates the information and saves the task in MySQL.
- Flask returns a response.
- The frontend reloads the task list to display the new task.

### Authentication and CORS

- Flask handles user registration, login, and logout.
- Login creates a session cookie.
- The frontend uses credentials when making API requests so the browser can send and receive the session cookie.
- Flask and API Gateway are configured to allow requests from the Amplify website.
- CORS allows the frontend and backend to communicate even though they use different domains.

## 12. Updating the Frontend Through S3 and Amplify

The frontend is deployed separately from the Flask backend.

The frontend deployment process uses an S3 bucket to provide the built website files to AWS Amplify.

When frontend changes are made:

1. Make changes to the HTML, CSS, and JavaScript files.
2. Build or prepare the updated frontend files.
3. Upload the updated frontend files to the S3 bucket.
4. Use the updated files as the source for the Amplify deployment.
5. Amplify publishes the updated website.
6. Users access the updated version through the Amplify website URL.

Amplify hosts the static frontend so users can access the application through a public HTTPS website.

The frontend and backend can be updated separately:
- Frontend changes are deployed through S3 and Amplify.
- Backend changes are pulled from GitHub, rebuilt into a Docker image, and redeployed through Kubernetes.

## 13. Final Deployment Architecture

The project uses several AWS and Kubernetes services working together:

- **AWS EC2:** Hosts the Minikube Kubernetes cluster.
- **Minikube:** Runs the Kubernetes cluster on EC2.
- **Kubernetes:** Manages the Flask and MySQL containers.
- **Docker:** Builds and packages the Flask application.
- **GitHub:** Stores the source code and provides backend updates.
- **API Gateway:** Connects frontend requests to Flask.
- **Amazon S3:** Stores the frontend deployment files.
- **AWS Amplify:** Hosts the public frontend website.
- **MySQL:** Stores user accounts and task information.

## 14. Future Additions
- Load balancing
- Separate database from ec2 instance to dynamoDB / RDS
- Implement EKS (AWS kubernetes manager)
- Additional backup database
- Close access to EC2 server to only allow AWS services to directly connect. Only external access point being API gateway endpoints

### Overall Application Architecture

```text
                 USER
                   |
                   v
          AWS Amplify Website
             (Frontend)
                   |
                   v
             API Gateway
                   |
                   v
              EC2 Instance
                   |
                   v
          Minikube Kubernetes
                   |
             Flask Deployment
              (3 Replicas)
                   |
                   v
             MySQL Database
```

### Final Deployment

One EC2 instance running a Minikube Kubernetes cluster, three Flask application replicas, one MySQL replica in the original Kubernetes deployment, persistent database storage, Kubernetes Services, API Gateway, and an AWS Amplify-hosted frontend.

[Live Website](https://staging.d35dpyoszc9nx3.amplifyapp.com/)
